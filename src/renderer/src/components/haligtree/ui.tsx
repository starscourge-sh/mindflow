import { READ, SAID, TAKE_BACK } from '../../../../main/waits'
import { Children, cloneElement, createContext, Fragment, isValidElement, memo, useCallback, useContext, useEffect, useId, useLayoutEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { faceOf } from '@/lib/face-of'
import { afterLayout } from '@/lib/after-layout'
import { useAfterFirstPaint } from '@/lib/early-read'
import { scrollerOf } from '@/lib/note-place'
import { useToolKeys } from '@/lib/tool-keys'
import { caretTakesEscape, layerOpen, menuShowing } from '@/lib/menu-keys'
import { tagHue } from '@/extensions/tokens'
import { createPortal, flushSync } from 'react-dom'
import { elementScroll, useVirtualizer, type VirtualItem, type Virtualizer } from '@tanstack/react-virtual'
import { Check, ChevronRight, CircleX, Plus, Tag as TagMark, type LucideIcon } from 'lucide-react'
import { AliveIcon } from '@/components/ui/alive-icon'
import { Check as Ticked } from '@/components/ui/icons'
import XIcon from '@/components/ui/x-icon'
import { AnimatePresence, motion } from 'motion/react'
import { BlurLayers, clearOfFoot, useClearOfFootHole } from './blur-edge'
import { byKeys, EASE, glides, glideWay, hush, shift, speak, speakAfter, still } from '@/lib/motion'
import { ROWS_MOVING } from '@/lib/row-folds'
import { FOLDING, SHUTTING } from '@/lib/room'
import { edgeProps, holdWidths } from '@/lib/edge'
import { Arrow } from './marks'
import { InHand } from './carry'
import Lenis from 'lenis'
import { afterPaint, call, useLive, haligtree } from '@/lib/haligtree'
import { UNATTRIBUTED, openSource, sources, type SourceSummary } from '@/lib/sources'
import { sourceRows } from '@/lib/source-rows'
import { NoteList } from '@/components/note-link/note-link-menu'
import { FieldOffers } from '@/components/suggestion/field-offers'
import type { SuggestionListHandle } from '@/components/suggestion/suggestion-renderer'
import { useReading, useReadsIn, useSeen } from '@/lib/reads-in'
import { useDecoded } from '@/lib/decoded'
import { chime, quietFor, setVolume, soundOn, type Cue } from '@/lib/sound'
import { stepTap } from '@/lib/haptics'
import { Slider } from '@/components/ui/slider'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import { useStoredChoice } from '@/lib/use-stored-flag'
import { useDetailsShown } from '@/lib/reading'
import { isKey, keyFor, keySaid, useKeyChanges, withKeys } from '@/lib/keys'
import { Kbd as ShadKbd, KbdGroup, TipText } from '@/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TermInfo, TermPlain } from './term'
import { wordFor } from '@/lib/words'
import { KindAsker } from './note-extras'
import { QuestionAsker } from './questions-view'
import { BookAsker } from './books'
import { HoldButton } from './hold-button'
import { NameInPlace } from './name-in-place'
import { VaultPicker } from './vault-picker'
import { ImportFolders } from './import-folders'
import { GoalAsker } from './goals-view'
import { MilestoneAsker } from './milestones'
import { RestoreAsker } from './restore-ask'
import { brief, num } from '../../../../main/dates'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { OrbState } from 'thinking-orbs'
import { Orb } from './orb'
import { SaveTroubleLine } from './save-trouble'
import { RecordingLeftLine, useRecordingsLeft } from './recording-left'
import { ImportDoneCard, ImportProgress } from './import-done'
import { ApkgAskSheet } from './apkg-ask'
import { chooseBackupFolder } from '@/lib/backups'
import { useSaveTrouble } from '@/lib/save-trouble'
import { Beam, beam, startWorking } from './beam'
import type { AnimatedIconHandle, AnimatedIconProps } from '@/components/ui/types'
import TriangleAlertIcon from '@/components/ui/triangle-alert-icon'
import { GHOST } from './ghost'
import { Avatar, PersonMenu } from './avatar'
import { pasteAvatar, pickAvatar, setAvatar } from '@/lib/people'
import { near } from '../../../../main/near'
import { asideItem, canSplit, keepTitle, openAside, useHere, useListHere, usePane } from '@/lib/split'
import { grouped } from '@/lib/menu-fold'
import { ISLAND } from '@/lib/float'
import { MenuIsland } from './menu-island'
import { RowMenu, RowMenuButton, copyLinkItem, type RowItem } from './row-menu'
import { useCloseBeside } from '@/lib/show-in-list'
import { openApart, openSmall, smallHolds } from '@/lib/apart'
import { windowRow } from '@/lib/window-row'
import { hoverNote } from './note-preview'
import { quoted } from '../../../../main/clip'
import { ArrowDown, ArrowUp } from '@/components/ui/icons'
import { APP_NAME } from '../../../../main/name'
import { formatBarShown } from '@/components/selection/selection-menu'
import { NoteQuestions, useQuestionsHere } from './note-questions'
import '@/lib/carry-cursor'
import { Rest } from './scenery'
import { FLOAT_ROOM } from '@/lib/traffic-lights'
import { whenTaken } from '@/lib/field-left'

/**
 * True from a press in the words that picks some of them until the pick is let
 * go: the pointer that just picked words, coming to rest on a control (quick
 * capture's kind button sits at the end of its one line), opens no tip over them.
 * Asked only when a tip would open, of the selection's own ends: read on every
 * change of the selection, the browser laid the page out for it each time (a
 * long paste moved the caret once a stretch, and the whole note was laid out).
 */
let pressInWords = false
const pickingWords = (): boolean => {
  const selection = document.getSelection()
  return pressInWords && !!selection?.rangeCount && !selection.getRangeAt(0).collapsed
}
/**
 * How many popovers that are tied to a thing on the page and hold the stage are up (the Calendar's, on a draft or
 * on an event or a task): while one is, no tip comes up beside or over it from anything outside it, the thing's
 * own name included. One floating thing at a time, as with the format bar. Counted, so two never leave it stuck.
 */
let staged = 0
/** Call as such a popover comes up; what it gives back is called as it goes. */
export const stage = (): (() => void) => (staged++, () => void staged--)
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', (event) => {
    pressInWords = event.target instanceof Element && !!event.target.closest('[contenteditable=true]')
  }, true)
}

/** How long after an Undo's sound the undone thing stays quiet as it puts itself back: one action, one sound. */
const UNDO_HUSH = 900

/**
 * The few parts every view is built from, so the views read as one app. The
 * look follows Linear and Todoist: a quiet header with a count, rows that are
 * one line of meaning and one of detail, properties down the right, and an
 * empty state that says what the view is for and how to fill it.
 */

/**
 * How wide a list is beside an open page: one width for every list, dragged
 * at its right edge (double-click puts it back), kept between visits. A list
 * of titles needs a column, not half the window.
 */
const LIST_WIDTH = 'list-width'
/** The narrowest a list beside an open page is: the drag's own floor, whatever width was kept or the page leaves it. */
const LIST_LEAST = 280
/** The most it takes: the open page is what you came for, so it always keeps the larger side (the owner, 28 Nov, twice: "why does the list get so wide?"; at 60% a list once dragged wide left the note the smaller part). */
const LIST_MOST = 0.3
function useListWidth(): [string, React.JSX.Element] {
  const [width, setWidth] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(LIST_WIDTH)) || 400
    } catch {
      return 400
    }
  })
  const keep = (next: number): void => {
    setWidth(next)
    try {
      localStorage.setItem(LIST_WIDTH, String(Math.round(next)))
    } catch {
      // This window only.
    }
  }
  const grip = (
    <div
      {...edgeProps({
        label: 'Drag to resize the list',
        now: (grip) => Math.round(grip.parentElement!.getBoundingClientRect().width),
        range: (grip) => {
          // The page it stands in: the first box around it with a width of its own. A wrapper drawn with none
          // (display: contents) measured 0, so the most the list could take was 0 and every drag pinned it to its least.
          let page = grip.parentElement!.parentElement
          while (page && !page.getBoundingClientRect().width) page = page.parentElement
          return [LIST_LEAST, (page?.getBoundingClientRect().width ?? 0) * LIST_MOST]
        },
        home: () => 400,
        // The list alone widens under the hand, and the page beside it is laid out once, as it is let go: kept and drawn
        // again on every move, the list, its rows and the note were all laid out each time (23 Dec).
        onStart: (grip) => holdWidths(grip.closest('[data-pane-card]')?.querySelectorAll<HTMLElement>('.note-pane > *') ?? []),
        onMove: (next, grip) => void (grip.parentElement!.style.width = `${next}px`),
        onKeep: keep
      })}
      data-home={width === 400 || undefined}
      className="group/grip absolute inset-y-0 -right-1.5 z-20 w-3 cursor-col-resize outline-none"
    >
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-transparent transition-[background-color,scale] duration-150 ease-(--mf-ease) group-hover/grip:bg-ring/60 group-focus-visible/grip:bg-ring group-active/grip:bg-ring group-data-home/grip:group-active/grip:scale-x-[3] motion-reduce:transition-none" />
    </div>
  )
  return [`${width}px`, grip]
}

/** A header action's own rows, given to its line's ⋯ menu (FitActions): where it stands among the rest, and its group. */
type Fold = { id: string; at: HTMLElement; rows: ReactNode; group: string; only?: () => void }
const FoldsInto = createContext<((id: string, fold: Fold | null) => void) | null>(null)

/**
 * What a header action is as rows of its line's ⋯ menu (icon, words, keys; a
 * submenu for a choice), for when the line is too narrow for the actions:
 * written beside the action itself, so the two never drift apart. In the menu
 * in the order the actions stand on the line, each run of one group in a
 * rounded group of its own. Outside a page's line, nothing.
 */
export function MenuRows({ children, group = '', only }: {
  children: ReactNode
  /** Rows of one group sit together, a line between groups: the list's view, its pane. */
  group?: string
  /** A single row that opens something: with no other row behind the ⋯, pressing the ⋯ opens that at once, never a menu of one row (Gems' “Display…”). */
  only?: () => void
}): React.JSX.Element | null {
  const into = useContext(FoldsInto)
  const at = useRef<HTMLSpanElement>(null)
  const id = useId()
  useLayoutEffect(() => void (into && at.current && into(id, { id, at: at.current, rows: children, group, only })))
  useLayoutEffect(() => () => into?.(id, null), [into, id])
  return into ? <span ref={at} hidden data-fold-row /> : null
}

/**
 * A header action that is a button: on the line, a button with its words (or
 * only its icon), its tip and keys; folded behind ⋯, a menu row of the same
 * icon, words and keys.
 */
export function Act({ label, tip, keys, icon: Icon, onSelect, words = true, group, variant = 'ghost', disabled, children, ...rest }: {
  label: string
  /** The tip, where it says more than the words. */
  tip?: string
  keys?: string
  icon?: React.ComponentType<{ className?: string }>
  onSelect: () => void
  /** Its words on the line too, not only its icon. */
  words?: boolean
  group?: string
  variant?: 'ghost' | 'secondary' | 'outline'
  disabled?: boolean
  /** What the line shows instead of icon and words (a count that rolls). */
  children?: ReactNode
} & { [data: `data-${string}`]: string | number | undefined }): React.JSX.Element {
  return (
    <>
      <Tip label={keys ? `${tip ?? label}  ${keys}` : tip ?? label}>
        <Button variant={variant} size={words ? 'default' : 'icon'} aria-label={label} disabled={disabled} onClick={() => onSelect()} {...rest}>
          {children ?? <>{Icon && <Icon className="size-3.5" />}{words && label}</>}
        </Button>
      </Tip>
      <MenuRows group={group}><FoldItem label={label} keys={keys} icon={Icon} disabled={disabled} onSelect={onSelect} /></MenuRows>
    </>
  )
}

/** One row of a ⋯ menu: icon, words, keys, a tick when on. */
export function FoldItem({ label, keys, icon: Icon, onSelect, disabled, on }: { label: ReactNode; keys?: string; icon?: React.ComponentType<{ className?: string }>; onSelect: () => void; disabled?: boolean; on?: boolean }): React.JSX.Element {
  return (
    <DropdownMenuItem disabled={disabled} onSelect={() => onSelect()}>
      {/* At the row's icon size: an app icon drawn larger otherwise made its row taller than the rest. */}
      {Icon ? <Icon className="size-3.5 shrink-0 text-muted-foreground" /> : <span aria-hidden className="size-3.5 shrink-0" />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {on && <Check className="size-3.5 text-(--mf-accent-words)" />}
      {keys && <DropdownMenuShortcut>{keys}</DropdownMenuShortcut>}
    </DropdownMenuItem>
  )
}

/**
 * A page's actions, on the right of its header line, as long as they fit
 * there. A narrow pane of a split page (or a narrow window) has less room
 * than they need: then they wait behind one ⋯ button, as a menu of rows
 * (each action's MenuRows), in the same order.
 * `spare`, the least used, stands last and gives way first: behind a ⋯ of
 * its own rows in its place, the rest staying on the line, before everything folds.
 * Measured on the line itself, so it follows the pane, not the window.
 */
export function FitActions({ children, menu, keep, room, set, spare, always = false }: { children: ReactNode; /** Which set of actions this is, where a line changes one for another (a selection's, in place of the list's). */ set?: string; /** Always behind its ⋯, whatever the room: a list's tools, which never move onto the line or off it. */ always?: boolean; /** The menu's rows, where the actions do not give their own (MenuRows): a reader's bar. Never the bar's bare icons in a column. */ menu?: ReactNode; /** Never folded behind ⋯: a list's search, a box to type in, not a menu line. */ keep?: ReactNode; /** What sets the line's width (the list narrowed beside a note): measured again, at once, when it changes. */ room?: unknown; /** The least used actions, on the line first, and their rows for ⋯ when they are the first to give way (a reader's “Read to me”). */ spare?: { actions: ReactNode; rows: ReactNode } }): React.JSX.Element {
  const line = useRef<HTMLDivElement>(null)
  // How much has given way: 0 nothing, then the spare actions (when there are any), then all of them.
  const most = spare ? 2 : 1
  const [level, setLevel] = useState(0)
  // Another set of actions is measured afresh: the room the last one asked for says nothing of it. Kept, a selection too wide
  // for the line left the list's own Sort behind ⋯ once it was let go, with room to spare (22 Dec frames).
  const [measured, setMeasured] = useState(set)
  if (measured !== set) (setMeasured(set), setLevel(0))
  const folded = always || level === most
  // The width the line took at each level, the last time it was drawn at that level.
  const need = useRef<number[]>([])
  const [open, setOpen] = useState(false)
  // Each action's rows, kept as they draw; the menu is drawn again only while it is open.
  const folds = useRef(new Map<string, Fold>())
  const openNow = useRef(open)
  openNow.current = open
  const press = (to: boolean): void => {
    const [first, ...rest] = [...folds.current.values()].filter((one) => one.at.isConnected)
    if (to && !menu && first?.only && !rest.length) return first.only()
    setOpen(to)
  }
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [into] = useState(() => (id: string, fold: Fold | null): void => {
    if (fold) folds.current.set(id, fold)
    else folds.current.delete(id)
    if (openNow.current) redraw()
  })
  // Not measured while the page it is on waits unseen for its reads: a list
  // held back beside a note would lay out the whole window in the note's
  // first frame. Measured in the frame it goes on show, before it is painted.
  const seen = useSeen()
  // Measured when the line or what is on it changes size, never on every
  // draw: each measure in the middle of a draw lays out the whole window.
  useLayoutEffect(() => {
    const box = line.current
    if (!box || !seen || always) return
    const fit = (): void => {
      if (level < most) need.current[level] = box.scrollWidth
      if (level < most && box.scrollWidth > box.clientWidth + 1) setLevel(level + 1)
      else if (level > 0 && box.clientWidth >= need.current[level - 1]) setLevel(level - 1)
    }
    // Measured by the observer alone, which reports once as it starts and again as sizes change, each
    // time after the browser's own layout and before the frame is painted: measured a frame later, a
    // narrow line drew every button and then folded them into "More"; measured here and now, it made
    // the browser lay out the whole window in the middle of opening a note.
    const watch = new ResizeObserver(() => flushSync(fit))
    watch.observe(box)
    if (box.firstElementChild) watch.observe(box.firstElementChild)
    // The frame it comes on show, measured now as well: the observer's first word came a frame after the page was
    // painted, so a list sent here beside a task showed its actions whole, then folded them behind ⋯ and slid its count
    // and find field 26 to 38px right (qa/no-flash.mjs open:task). The page is laid out to be painted anyway.
    if (seen) fit()
    return () => watch.disconnect()
  }, [level, most, room, seen, always])
  useEffect(() => setOpen(false), [level])
  // In the order the actions stand on the line.
  const rows = open && !menu ? [...folds.current.values()].filter((one) => one.at.isConnected).sort((a, b) => (a.at.compareDocumentPosition(b.at) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)) : []
  return (
    // Overflowing to the right, never the left, so the line can measure what does not fit.
    // Never narrower than the ⋯ itself: a crowded line gives up its count before its menu.
    <div ref={line} data-fit-line data-list-more={always ? '' : undefined} className={cn('flex min-w-7 items-center', always ? 'shrink-0' : 'flex-1 overflow-hidden')}>
      {/* Folded, the line gives up its count's last letters before any of the ⋯: cut by the line's edge, it was one dot. */}
      <div className={cn('ml-auto flex items-center gap-2', folded ? 'min-w-0' : 'shrink-0')}>
      {keep && (folded ? <span className="flex min-w-0 items-center gap-1 overflow-hidden">{keep}</span> : keep)}
      <FoldsInto.Provider value={into}>
      {folded ? (
        // A menu as the note's ⋯ is (note-extras.tsx): rows of icon, words and keys, grouped. The bar's own buttons
        // stay mounted unseen, never moved into it, so opening it builds only its rows: moving them in made every
        // button, tip and menu of the bar anew on each opening, and their keys (F, ⌘F) still answer while it is shut.
        <>
          <DropdownMenu modal={false} open={open} onOpenChange={press}>
            <Tip label="More">
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="More" data-fit-more className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground data-[state=open]:bg-accent/60 data-[state=open]:text-foreground">
                  <AliveIcon icon={DotsHorizontalIcon} size={16} />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="end" className="w-64" data-fit-menu>
              {menu ?? grouped<Fold | 'separator' | { island: string; rows: Fold[] }>(rows.flatMap((one, at) => (at > 0 && one.group !== rows[at - 1].group ? ['separator' as const, one] : [one]))).map((one, at) => (
                one === 'separator' ? null
                  : 'island' in one ? <MenuIsland key={`group-${at}`} title={one.island} said={false}>{one.rows.map((row) => <Fragment key={row.id}>{row.rows}</Fragment>)}</MenuIsland>
                  : <Fragment key={one.id}>{one.rows}</Fragment>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <div hidden>{children}{spare?.actions}</div>
        </>
      ) : level === 1 && spare ? (
        // Only the spare actions gave way: the rest stay on the line, the spare behind a ⋯ of their own rows.
        <>
          {children}
          <div hidden>{spare.actions}</div>
          <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
            <Tip label="More">
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="More" data-fit-more className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground data-[state=open]:bg-accent/60 data-[state=open]:text-foreground">
                  <AliveIcon icon={DotsHorizontalIcon} size={16} />
                </button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="end" className="w-64" data-fit-menu>{spare.rows}</DropdownMenuContent>
          </DropdownMenu>
        </>
      ) : <>{children}{spare?.actions}</>}
      </FoldsInto.Provider>
      </div>
    </div>
  )
}

/** A view's frame: title, a muted count, actions on the right, then the body. */
/** The boxes an element is drawn as: itself, or, where it is `display: contents` (no box of its own), its children's. */
export const drawnBoxes = (el: Element): HTMLElement[] =>
  getComputedStyle(el).display === 'contents' ? [...el.children].flatMap(drawnBoxes) : [el as HTMLElement]

/** How wide an element is drawn, across its children's boxes where it has none of its own (`display: contents`). */
export const drawnWidth = (el: Element): number => {
  const boxes = drawnBoxes(el).map((one) => one.getBoundingClientRect()).filter((one) => one.width)
  return boxes.length ? Math.max(...boxes.map((one) => one.right)) - Math.min(...boxes.map((one) => one.left)) : 0
}

export function Page({ title, lead, count, unit = ['item', 'items'], more, actions, search, main, tools, children, aside = false, wide = false, fit = false, beside, waiting = false, apart = false, dock = false }: {
  title: ReactNode
  /** The body takes the whole width and height under the line, for a panel docked at the page's right edge (Media's PDFs): the line keeps its column, and the body's parts scroll inside themselves. */
  dock?: boolean
  /**
   * A list beside the note it was opened onto: it comes in whole on its own,
   * in its own place, and never keeps the note waiting (lib/reads-in.tsx).
   */
  apart?: boolean
  /**
   * A read the page is drawn from has not answered yet: the page waits whole,
   * its line and its body, so nothing on it (the count, a box, a sorted list)
   * comes a beat after the rest. Never longer than its slowest read. A part
   * on it with reads of its own says so with `useReading`.
   */
  waiting?: boolean
  /** On the left of the line, before the count: what the page is showing, like a week's dates. */
  lead?: ReactNode
  /** Drawn over the scrolling body, given it: the page's contents. */
  beside?: (box: HTMLDivElement | null) => ReactNode
  /** The body is exactly the window's height: a page of boxes or columns that each scroll inside themselves (the week, the Matrix), so the page itself never does. 'columns': only once there is room for two columns; narrower, the boxes stack and the page scrolls. */
  fit?: boolean | 'columns'
  /** The body takes every bit of the window's width, even with a page-wide reading column: a week of days needs the room. The line above keeps the shared column, so its tabs never move between pages. */
  wide?: boolean
  /** What the count counts, one and many. */
  unit?: [string, string]
  /** Said after the count where there is room ("· 1 done today"); gone on a narrow page, never cutting the count short. */
  more?: string
  /** A list beside an open item: in focus it goes, and the item has the window. */
  aside?: boolean
  count?: number
  actions?: ReactNode
  /** The list's search, before the actions: it stays on the line when they fold behind ⋯. */
  search?: ReactNode
  /** The page's main action ("New page"), on the line after the search. */
  main?: ReactNode
  /**
   * A list's tools (Sort, View as, Display), always behind one ⋯ at the line's end. Given, the line
   * keeps one shape in every state: `actions` first, then the count, the search, `main` and the ⋯, from the right
   * edge in, so nothing moves into or out of the menu and nothing on the right moves (qa/list-toolbar-steady.mjs).
   */
  tools?: ReactNode
  children: ReactNode
}): React.JSX.Element {
  // A list never takes more than the drag allows (60%), so a width kept from a wider window cannot squeeze the page.
  const [listWidth, grip] = useListWidth()
  // Drawn once, when its reads and those of every part on it are in (lib/reads-in.tsx).
  const { provide, style } = useReadsIn(waiting, apart, { label: window.api?.testRun ? `Page ${typeof title === 'string' ? title : ''}` : '' })
  // A list beside an open item is never narrower than its tabs: dragged in, or kept from a wider list, a tab was cut to "Goa".
  const leadBox = useRef<HTMLSpanElement>(null)
  const [leadNeed, setLeadNeed] = useState(0)
  const column = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const node = leadBox.current?.querySelector<HTMLElement>('[data-list-tabs]') ?? null
    const own = column.current
    if (!aside || !own) return setLeadNeed(0)
    // The tabs whole, and the count beside them whole too ("5 open", never "5 oper"). The count's room is held
    // from the first frame, at its widest (three figures, or more once there are more): a list sent here for one
    // note comes in a beat after it, and taking the count's room then moved the note over (a question, 39px).
    // Its tabs as drawn: a `contents` wrapper has no box of its own (its offsetWidth is 0), so its children's are read.
    // Tabs that float at the list's foot (FloatingSwitch) are not on the line and ask the list for no width: a pill that
    // does not fit its column stands at the column's top instead (tab-chips.tsx). Once it asked, and the list's width
    // hung on the pill, the pill's on the list's width: a task opened beside the list drew it at one width, then
    // another, then back, the open page sliding 140px as it did (qa/no-flash.mjs, 10 Dec).
    const measure = (): void => {
      if (!node) return setLeadNeed(0)
      const tabs = drawnWidth(node)
      const header = node.closest('header')
      const count = header?.querySelector<HTMLElement>('[data-list-count]')
      const room = header?.querySelector<HTMLElement>('[data-count-room]')
      const said = Math.max(count?.scrollWidth ?? 0, room?.scrollWidth ?? 0)
      // A search folded to its magnifier and the ⋯ the actions fold behind stand on the line too: their room as well,
      // or the count was squeezed between them ("6 o", Tasks beside a task with its list kept narrow).
      const search = header?.querySelector<HTMLElement>('label[data-list-search="fold"]')
      // Counted folded (its magnifier, 28px) whatever it is now: counted open, it kept the list wide enough never to fold.
      const more = search ? 28 + 40 : 0
      // A list's toolbar: the whole right-hand group, its count held at its widest.
      const group = header?.querySelector<HTMLElement>('[data-list-toolbar]')
      // A list's toolbar beside a note is drawn short (Page's `short` rule: no count, the main action its icon), so the list
      // keeps about the width it had before and the note its room: each control counted at an icon's width, never as it
      // is drawn now (measured while the line is still wide, it held the list wide, 3 Dec: a title took three lines).
      if (group) return setLeadNeed(tabs + [...group.children].filter((one) => !one.matches('[data-list-count]')).reduce((sum, one) => sum + Math.min((one as HTMLElement).offsetWidth || 32, 40) + 10, 0) + 48)
      setLeadNeed(tabs + (said ? said + 30 : 0) + more)
    }
    const watch = new ResizeObserver(measure)
    // A `contents` element is never resized itself: its children are watched.
    for (const one of node ? drawnBoxes(node) : []) watch.observe(one)
    measure()
    return () => watch.disconnect()
  }, [aside, !!lead, count]) // eslint-disable-line react-hooks/exhaustive-deps
  // A list's toolbar (`tools` or `main` given): one shape in every state.
  const bar = tools !== undefined || main !== undefined
  // A count of something else ("3 selected" let go, back to "4 to read") takes its number at once, its words with it: rolled,
  // the old number stood under the new words, "3 to read" over four rows (13 Dec frames).
  const countSaid = count ? <span data-list-count={count}
    // With tabs on the line it stands at the right, in a smaller size, so it never reads as one more tab. No hairline: the
    // tabs are at the other end, and it stood alone before the number ("| 63 notes and gems", 22 Dec).
    className={cn('min-w-0 truncate whitespace-nowrap tabular-nums', bar ? 'text-xs @max-[36rem]/line:hidden' : lead && 'mr-2 text-xs', unit[1] === 'selected' && 'font-medium text-foreground')}><Rolling key={unit[1]} text={count} /> {count === 1 ? unit[0] : unit[1]}{more && <span className="@max-[44rem]/page:hidden"> · {more}</span>}</span> : null
  // Beside an open item the list is a page of its own for what is in it (@container/page): sized by the whole pane, the
  // Matrix laid its four boxes out two by two in a list a third as wide, and words broke mid-word ("oxygenato r", 13 Dec).
  // Its own classes still ask the pane, the container above it.
  return provide(
    <section ref={column} data-chrome={aside || undefined} data-apart={apart ? 'list' : undefined} className={cn('relative flex min-w-0 flex-1 flex-col', aside && 'hidden flex-none @[56rem]/page:flex @container/page')}
      style={{ ...(aside ? { width: listWidth, maxWidth: `${LIST_MOST * 100}%`, minWidth: Math.max(LIST_LEAST, leadNeed ? leadNeed + 48 : 0) } : {}), ...style }}>
      {aside && grip}
      {/* The window's toolbar already names the section, so this line only
          carries what it shows (lead), the count and the actions, and goes when it has none. */}
      {(count !== undefined || actions || lead || search || bar) && (
        // Clipped to its own column, so it never draws over the page beside it; beside an open item the list keeps the room its tabs and count need (leadNeed).
        <header data-chrome={aside || undefined} className={`page-column @container/line flex h-10 min-w-0 shrink-0 items-center gap-2 overflow-hidden border-b px-5 text-muted-foreground`}>
          {typeof title === 'string' && title.startsWith('#') ? <span className="font-medium text-foreground">{title}</span> : null}
          {lead && <span ref={leadBox} className="contents">{lead}</span>}
          {lead && aside && count !== undefined && <span aria-hidden data-count-room className="invisible absolute mr-2 text-xs whitespace-nowrap tabular-nums">{num(Math.max(count ?? 0, 888))} {unit[1]}</span>}
          {/* With tabs or a switch at the line's left (lead), the count goes to the right, before the actions, so it is
              never read as one more tab; without, it opens the line. Said plainly when it counts what is picked. */}
          {/* Count alone opens the line, on the list's ink edge where the header's words already start (qa/list-edges.mjs; a 3px
              pull left over from the boxed tab track put it 11px out, 26 Nov). */}
          {bar ? (
            // A list's toolbar: one shape in every state, set from the right edge in.
            // It gives way only as its search opens in a narrow pane: the field takes the room the icons leave, the ⋯ stays.
            <div data-list-toolbar className="ml-auto flex min-w-0 items-center gap-2 [&>*]:shrink-0 [&>[data-list-search]]:shrink">
              {actions}
              {countSaid}
              {search}
              {!aside && main}
              {tools !== undefined && <FitActions always>{tools}</FitActions>}
            </div>
          ) : <>
          {count && !lead ? <span>{countSaid}</span> : null}
          {/* The count is on the same line: measured again the moment it comes or changes, not a frame later by the observer. */}
          <FitActions keep={lead && count ? <>{countSaid}{search}</> : search} set={unit[1]} room={`${aside ? listWidth : 'page'} ${count ?? ''} ${count === 1 ? unit[0] : unit[1]}`}>{actions}</FitActions>
          </>}
        </header>
      )}
      <SmoothScroll wide={wide || dock} fit={fit || dock} dock={dock} beside={beside}>{children}</SmoothScroll>
      {aside && main && <ListFoot>{main}</ListFoot>}
    </section>
  ) as React.JSX.Element
}

/** What floats over a page's foot, so its round ↓ stands above it and its last row ends clear of it. */
const ON_FOOT = '[data-float-switch], [data-list-foot]'
/**
 * A list's main button while something is open beside it: whole, its words said, at the foot of the list it adds to (the
 * owner, 20 Dec: "at this view, we need to move 'new goal' to here … at the bottom"). In the narrow bar over the list it
 * was a bare + or behind the “…”. The round ↓ (MoreBelow) and a floating switch stand over it, as they do over each other.
 */
function ListFoot({ children }: { children: ReactNode }): React.JSX.Element {
  const button = useRef<HTMLSpanElement>(null)
  useClearOfFootHole(button)
  useLayoutEffect(() => {
    const told = (): void => void window.dispatchEvent(new Event('mf-float-switch'))
    told()
    return told
  }, [])
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center pt-1 pb-5">
      {/* The list goes out under it, as a note's words do under its bar: its rows ran sharp behind the button's words. */}
      <BlurLayers className="mf-blur-bar" />
      <span ref={button} data-list-foot className="pointer-events-auto relative z-30 flex rounded-md shadow-(--mf-panel-shadow) animate-in fade-in-0 duration-200">{children}</span>
    </div>
  )
}

/** Marks a line tells you to type ([[, @, /, #), standing alone as a word: drawn as code, so they read as what to press. */
export const TYPED_MARKS = ['[[', '@', '/', '#']
export function TypedMark({ children }: { children: string }): React.JSX.Element {
  return <code className="rounded bg-accent px-1 font-mono text-[0.92em]">{children}</code>
}
/** Plain words with any mark standing alone in them drawn as a TypedMark. */
export function WithMarks({ text }: { text: string }): React.JSX.Element {
  return <>{text.split(/(\s+)/).map((word, i) => (TYPED_MARKS.includes(word) ? <TypedMark key={i}>{word}</TypedMark> : word))}</>
}

/**
 * A sentence that tells you something, typed out a word at a time as it
 * arrives, a beat after the page paints so the motion is seen rather than
 * lost in the opening frame, so the app reads as if it is talking to you rather than showing a
 * label (textmotion.dev's word reveal). Typed again when the words change.
 * Plain text when Motion is off.
 */
export function Typed({ text, className, step = 40, delay: asked = 700, story = false, within }: { text: string; className?: string; step?: number; delay?: number; story?: boolean; /** Every word under way by this many ms: a line that has to be read at once (a page's hint). */ within?: number }): React.JSX.Element {
  // Never sooner than a beat after it appears: typed with the first paint it
  // reads as noise, not as something said to you. Only a line that answers
  // what you just did (delay 0) starts at once.
  const delay = asked === 0 ? 0 : Math.max(asked, 600)
  const words = text.split(/(\s+)/)
  // Paced like someone typing it: a word takes as long as its letters (about
  // 28ms each at the usual step), a short gap between words, a breath after a
  // comma and a longer one after a full stop. Even spacing read as a reveal,
  // and too fast to feel said.
  const starts: number[] = []
  let at = 0
  for (const word of words) {
    starts.push(at)
    if (/^\s+$/.test(word)) continue
    at += word.length * step * 0.7 + 70 + (/[.!?:]$/.test(word) ? 200 : /[,;]$/.test(word) ? 100 : 0)
  }
  // Squeezed to fit, the same rhythm faster: the last word starts by `within`.
  const last = starts.at(-1) ?? 0
  if (within !== undefined && last > within) {
    for (let i = 0; i < starts.length; i += 1) starts[i] = Math.round((starts[i] * within) / last)
    at = within
  }
  // One voice at a time (lib/motion.ts): settled when the words arrive, so a
  // later render never starts it again. A second line waits its turn.
  const id = useId()
  const turn = useRef<{ text: string; speaks: boolean } | null>(null)
  const long = delay + at + 364
  const root = document.documentElement
  // A line in a sequence takes its turn as told; any other may always speak,
  // except while the welcome holds the screen, and its turn is found below.
  if (turn.current?.text !== text) turn.current = { text, speaks: story ? speak(id, text, long, true) : !root.hasAttribute('data-welcoming') && !root.hasAttribute('data-welcome-ph') }
  // Another line on screen already has the voice: this one is simply there (lib/motion.ts, speakAfter).
  const [hushed, setHushed] = useState(false)
  const speaks = turn.current.speaks && !hushed && root.dataset.motion !== 'off'
  const line = useRef<HTMLSpanElement>(null)
  // Its place in the queue, found once the page it is on is the one showing
  // (a page just left no longer counts), and before anything is painted.
  // Once for each set of words: React's development checks stop and start
  // every effect, and asked twice the line would queue behind itself and its
  // words would start late twice over.
  const queued = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (story || queued.current === text) return
    queued.current = text
    if (!turn.current?.speaks || root.dataset.motion === 'off') return
    // Set before the first paint, so a line that does not speak is never seen typing.
    setHushed(speakAfter(id, long) === null)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  // Its turn given up a moment after it goes, not at once: the same checks
  // stop this effect while the line is still on screen and start it again.
  const going = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    clearTimeout(going.current)
    return () => void (going.current = setTimeout(() => hush(id)))
  }, [id])
  return (
    <span key={text} ref={line} data-line={id} className={className} role="note" aria-label={text}>
      {words.map((word, index) =>
        /^\s+$/.test(word) ? word : (
          <span key={index} aria-hidden className={speaks ? 'mf-typed' : 'inline-block'}
          style={speaks ? { animationDelay: `${delay + starts[index]}ms` } : undefined}>
            {/* A shortcut in a sentence is drawn as keys, one cap each. */}
            {/[⌃⌥⇧⌘]/.test(word)
              ? (() => {
                  // "⌘↵," ends a clause: the comma is the sentence's, not a key. "⌘," stays a key.
                  const [, keys, mark = ''] = word.match(/^(.*[⌃⌥⇧⌘].*[^⌃⌥⇧⌘])([.,;:])$/) ?? [, word]
                  return <><KbdGroup className="translate-y-[-1px] align-middle">{Array.from(keys!).map((key, n) => <Kbd key={n}>{key}</Kbd>)}</KbdGroup>{mark}</>
                })()
              : TYPED_MARKS.includes(word) ? <TypedMark>{word}</TypedMark> : word}
          </span>
        )
      )}
    </span>
  )
}

/**
 * A page's one main action (“New goal”, “New event”, Books' “Add”, the Queue's “Start reading”, Review's “Study now”):
 * filled, and the only filled button on its page, the same on every page (the owner, 21 Dec: "what is the CTA on this
 * page and have you stayed consistent with other pages?"). `quiet` is the same box outlined, for a second “New …” on a
 * page that has its main one already (Review's “Make a card”, an example's own “New goal”). A + leads it, or `icon`.
 */
export function NewButton({ children, className, quiet = false, icon = <Plus className="size-3.5" />, ...rest }: React.ComponentProps<typeof Button> & { quiet?: boolean; icon?: ReactNode }): React.JSX.Element {
  return <Button variant={quiet ? 'outline' : 'default'} data-main-act={quiet ? undefined : ''} size="sm" className={cn('h-7 cursor-pointer px-3', !quiet && 'aria-pressed:bg-primary/80', className)} {...rest}>{icon}{children}</Button>
}

/** An offer's quiet way out for good (“Stop suggesting names”, “Stop showing these”), at the end of its own line: muted words, their underline darkening pointed at. Never a button beside what is offered. */
export function StopLink(props: Omit<React.ComponentProps<'button'>, 'type' | 'className'>): React.JSX.Element {
  return <button type="button" {...props} className="cursor-pointer text-muted-foreground underline decoration-foreground/20 underline-offset-2 transition-colors hover:text-foreground hover:decoration-foreground/50" />
}

/**
 * What an empty view is for, and the one thing that fills it, under the scenery's painting: an empty view is the
 * first thing a new feature shows you, and it should not read as an error.
 */
export function Empty({ shaped = false, title, children, action, compact = false, art, arrow = true, found = false, seed }: {
  /** The painting's pick, where the page's example shows one too: the same one behind both. */
  seed?: string
  /** A search or filter that found nothing: words alone, never the painting of a rest (a scene for every miss was noise). */
  found?: boolean
  /** Done, not empty: the book's pages turn, it shuts, and a tick sits on it. */
  shaped?: boolean
  /** A picture of the place itself (a folder's own icon) in the book's stead. */
  art?: ReactNode
  /** The small hand-drawn arrow beside the action. */
  arrow?: boolean
  title: ReactNode
  children: ReactNode
  action?: ReactNode
  /** Sized for the prompt's narrow panel: less height above, a smaller shape. */
  compact?: boolean
}): React.JSX.Element {
  // Every empty page as Queue's: the scenery's painting melting into the page over its words (Rest), never a book drawn
  // in code (the owner, 5 Dec: "a css book which looks tacky"). A place with a picture of its own (a folder) shows that.
  const words = (
    <div data-empty data-shaped={shaped || undefined} className={`flex max-w-sm flex-col items-start gap-3 ${compact ? 'px-2 py-6' : 'px-5 pt-6 pb-[12vh]'}`}>
      {art}
      {/* A rest is a moment, not a missing list: its line at title size in the
          heading font, a step down in the prompt's narrow panel. */}
      <h2 className={compact ? 'text-heading font-semibold' : 'text-title font-medium'}>{title}</h2>
      <p className="leading-relaxed text-muted-foreground">{typeof children === 'string' ? <Typed text={children} step={30} /> : children}</p>
      {/* The one thing to do, with a small arrow in the margin pointing to it. */}
      {action && (
        <div className="flex items-center gap-1.5">
          {action}
          {arrow && <Arrow seed={typeof title === 'string' ? title : 'empty'} draw={() => !byKeys()} className="-mt-6" />}
        </div>
      )}
    </div>
  )
  return art || found ? words : <Rest seed={seed ?? (typeof title === 'string' ? title : 'empty')} compact={compact}>{words}</Rest>
}

/**
 * A search that found nothing, said the one way in every list (Tasks, Inbox, Writing, Gems, Questions, Sources): never a
 * blank page or a list's own empty picture under typed words (the owner, 9 Dec: "we need to hunt down all such and similar
 * bugs"). `what` names what was looked through; `also` is one more line before the way out.
 */
export function NoMatch({ typed, what = 'Nothing here', also }: { typed: string; what?: string; also?: string }): React.JSX.Element {
  return (
    <Empty found title="Nothing matches">
      {what} has “{typed.trim()}” in it. {also ? `${also} ` : ''}Escape clears the search.
    </Empty>
  )
}

/** A key, as shadcn draws one, with a hairline edge so it reads as a cap. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }): React.JSX.Element {
  return <ShadKbd className={cn('rounded border border-border/80 text-key', className)}>{children}</ShadKbd>
}

/**
 * A shortcut's keys as you press them now: changed in Settings, the new keys;
 * cleared, nothing. One cap per step (G I is two), or with `each` one per key
 * (⌘ and K apart).
 */
export function Pressed({ keys, each = false, className }: { keys: string; each?: boolean; className?: string }): React.JSX.Element | null {
  useKeyChanges()
  const now = keyFor(keys)
  if (!now) return null
  const caps = now.split(' ').flatMap((step) => (each ? (step.match(/[⌃⌥⇧⌘]|[^⌃⌥⇧⌘]+/g) ?? [step]) : [step]))
  return <>{caps.map((key, n) => <Kbd key={n} className={className}>{key}</Kbd>)}</>
}

/** A labelled run of properties, the right-hand column of an open item. */
export function Props({ children, className, fold = false }: { children: ReactNode; className?: string; fold?: boolean }): React.JSX.Element | null {
  // Beside an open note (`fold`), put away until asked for: the note opens as
  // a page to read. The details button over the note brings them out.
  const shown = useDetailsShown()
  // Study questions from the note, while they are out, take the Details' place, as the reader's chapter cards do
  // (the number of the asking, 0 when there are none).
  const asking = useQuestionsHere()
  const questions = asking > 0
  // Asked for (Details pressed, questions made), the column comes into sight. Beside the note it already is; in a
  // narrow window it stands under the whole note, and the note's own scroller brings it up. Marked as just shown, so
  // a menu that asked for it gives the focus to it as it closes (lib/quiet-focus.ts), not back to its button above.
  const box = useRef<HTMLElement>(null)
  const open = !fold || shown || questions
  const was = useRef(open)
  useLayoutEffect(() => {
    if (open && (!was.current || asking) && box.current) {
      box.current.scrollIntoView({ block: 'nearest' })
      box.current.dataset.revealed = ''
    }
    was.current = open
  }, [open, asking])
  if (fold && !shown && !questions) return null
  // One size for every row, whatever window it sits in: the prompt's larger
  // base made some rows grow and others not. A caller's classes are merged
  // over these, so the prompt's drawer can drop the width and the rule.
  // Questions take the Details' own width: wider, they squeezed the note to a letter a line beside a list.
  // Its foot kept clear of the floating "New" (data-new-room, main.css), as every scroller is: a task's last island
  // scrolled no further than under it, so "New" sat on the Reminder's “Pull” (week walk frames, 18 Dec).
  const aside = <aside ref={box} tabIndex={-1} data-chrome data-props data-new-room="" className={cn('flex w-full shrink-0 flex-col gap-px overflow-y-auto border-t p-3 pt-4 text-control text-muted-foreground outline-none @[40rem]/page:w-64 @[40rem]/page:border-t-0 @[40rem]/page:border-l', fold && 'mf-details', className)}>{fold && questions ? <NoteQuestions /> : children}</aside>
  return fold ? <FoldIslands.Provider value>{aside}</FoldIslands.Provider> : aside
}

/**
 * The ✕ that puts away what is open beside a list (a task's page and its
 * details), drawn as a split pane's own ✕: the same size, icon and place at
 * the right of its top row. Esc does the same from the list.
 */
export function CloseBeside({ onClose, label = 'Close', esc = true, className = '' }: { onClose: () => void; /** Where “Close” would read as the sheet's own act (Close the day): what leaving does. */ label?: string; /** False on a note, where Esc is the editor's (Vim's): never said where it does not close. */ esc?: boolean; className?: string }): React.JSX.Element {
  return (
    <Tip label={esc ? `${label}  Esc` : label}>
      <button type="button" data-close-beside aria-label={label} onClick={() => (chime('fold'), onClose())}
        className={`flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground ${className}`}>
        <AliveIcon icon={XIcon} size={14} />
      </button>
    </Tip>
  )
}

/**
 * The row over what is open beside its list, a task's page and a goal's the same: its place in that list on the left; on
 * the right its “…”, the very menu its row's right click opens, and the ✕ that puts it away. A note's (NoteHeader) has a
 * note's own tools before its “…” and ends in the same ✕.
 */
export function OpenHead({ left, menu, name, onClose, className = '' }: { left?: React.ReactNode; menu: () => RowItem[]; /** What it is called, for its “…” read aloud. */ name: string; /** Left out, the page it is beside says (BesideContext). */ onClose?: () => void; className?: string }): React.JSX.Element {
  const beside = useCloseBeside()
  const close = onClose ?? beside
  return (
    // data-note-head: in a window of its own its "…" and ✕ stay pressable under the strip that holds the window (note-window.tsx).
    <div data-note-head className={cn('flex min-h-7 w-full items-center', className)}>
      {left}
      <RowMenu items={menu}><span className="ml-auto flex"><RowMenuButton label={`${name} menu`} /></span></RowMenu>
      {close && <CloseBeside onClose={close} />}
    </div>
  )
}

/**
 * What stands under that row, a task's words and a goal's the same: beside its details it scrolls by itself, faded at its
 * top once scrolled, and the row stays, as a note's does. The row was in it until 22 Dec: scrolled, the name was cut
 * across and its “…” and ✕ were gone. On a narrow page the whole of it scrolls as one, row and all, as a note does.
 * data-grow: it keeps room at its foot for the floating switch, and its words take their full height (main.css).
 */
export const OpenWords = ({ children }: { children: React.ReactNode }): React.JSX.Element => (
  <div data-grow data-to-foot="" className="mf-more flex min-h-0 min-w-0 flex-1 flex-col @[40rem]/page:overflow-y-auto">{children}</div>
)

/**
 * Where an open item sits in its list, and the way to the next and the one
 * before, the way Linear's issue view has it: "3 / 426 ↓ ↑". ↓ and ↑ step
 * through the list whenever you are not typing. ⌃⌥J and ⌃⌥K step even while
 * you are (in the note, Vim's insert or normal mode too), and give the keyboard
 * back to the list, on the row of the one opened: J and K go on from there, and
 * ↵ on that row goes back into its words (useListKeys). The owner, 19 Dec: "ctrl+opt+j
 * to focus back onto the list so i can continue moving down".
 */
/** Whether the focus is in a page that takes its own list keys (↑ ↓ ⌫ ⌘A), as a note seen as a board does: the list round it stands down. */
export const ownKeys = (): boolean => !!(document.activeElement as HTMLElement | null)?.closest?.('[data-own-keys]')

export function Stepper({ at, total, onStep, turns = false }: { at: number; total: number; onStep: (to: number) => void; /** What it steps to turns a page as it opens: that is the step's one sound. */ turns?: boolean }): React.JSX.Element | null {
  const latest = useRef({ at, total, onStep, turns })
  latest.current = { at, total, onStep, turns }
  // Split, only the pane in front steps.
  const here = useHere()
  useKeyChanges()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      // ⌃⌥J and ⌃⌥K, from anywhere on the page: taken before the editor (and Vim) sees them. A menu or a box over the
      // page keeps its keys. At either end, nothing, as the arrow there is off.
      if (isKey(event, '⌃⌥J', '⌃⌥K')) {
        if (event.defaultPrevented || !here() || document.querySelector(HELD) || menuShowing()) return
        event.preventDefault()
        event.stopPropagation()
        const { at, total, onStep, turns } = latest.current
        const to = at + (isKey(event, '⌃⌥J') ? 1 : -1)
        if (to < 0 || to >= total) return
        // The keyboard on the list first, on the open one's row (the keyboard's row follows what is open), so the
        // list moves it on to the next one's row as it opens (useListKeys), gliding it into view.
        const row = keyRow((box.current?.closest('[data-pane]') ?? document).querySelector('[data-cursor]'))
        row?.focus({ preventScroll: true })
        if (document.activeElement !== row) (document.activeElement as HTMLElement | null)?.blur?.()
        if (!turns) chime('tap')
        return onStep(to)
      }
      // ⇧↑ and ⇧↓ are the list's, picking a run.
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || typing() || event.defaultPrevented || !here()) return
      // A page that takes its own list keys (a note seen as a board, its cards) keeps them while it has the focus.
      if (ownKeys()) return
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      const { at, total, onStep, turns } = latest.current
      const to = at + (event.key === 'ArrowDown' ? 1 : -1)
      if (to < 0 || to >= total) return
      event.preventDefault()
      event.stopPropagation()
      if (!turns) chime('tap')
      onStep(to)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  if (at < 0 || total < 2) return null
  const go = (by: 1 | -1): void => {
    if (!turns) chime('tap')
    onStep(at + by)
  }
  return (
    <div ref={box} data-stepper className="flex shrink-0 items-center gap-1 text-control text-muted-foreground">
      <span className="mr-1 shrink-0 whitespace-nowrap tabular-nums"><span className="text-foreground"><Rolling text={at + 1} /></span> / <Rolling text={total} /></span>
      <Tip label={`Next  ↓${keyFor('⌃⌥J') && `\n${keyFor('⌃⌥J')} while writing, back to the list`}`}><button type="button" aria-label="Next" disabled={at >= total - 1} onClick={() => go(1)} className="flex size-7 items-center justify-center rounded-md hover:bg-accent hover:text-foreground disabled:opacity-35"><ArrowDown className="size-4" /></button></Tip>
      <Tip label={`Previous  ↑${keyFor('⌃⌥K') && `\n${keyFor('⌃⌥K')} while writing, back to the list`}`}><button type="button" aria-label="Previous" disabled={at <= 0} onClick={() => go(-1)} className="flex size-7 items-center justify-center rounded-md hover:bg-accent hover:text-foreground disabled:opacity-35"><ArrowUp className="size-4" /></button></Tip>
    </div>
  )
}

/**
 * A property you type into, shaped exactly like a Prop row beside it: an
 * icon, the words, a hover. No boxes of different shapes down one column.
 * Enter or leaving keeps it.
 */
export function PropInput({ icon: Icon, value, placeholder, onSave, suffix, type = 'text', ghost, does, lead }: {
  icon: LucideIcon
  value: string
  placeholder: string
  onSave: (value: string) => void
  suffix?: string
  type?: 'text' | 'number'
  /** A faint example shown while it is empty, in place of the placeholder: never saved. */
  ghost?: string
  /** What the field does, in a line on hover, while it is empty. */
  does?: string
  /** A quiet word before what was saved, saying what it is ("Waiting on Sam"), as a date picker's lead does. */
  lead?: string
}): React.JSX.Element {
  const field = (
    <label data-ghost-field={ghost && !value ? '' : undefined} className="flex w-full cursor-text items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent focus-within:bg-accent">
      <Icon className="size-4 shrink-0" />
      {lead && value && <span data-lead className="shrink-0 text-control text-muted-foreground">{lead}</span>}
      <input
        type={type}
        min={type === 'number' ? 0 : undefined}
        step={type === 'number' ? 5 : undefined}
        defaultValue={value}
        placeholder={ghost ?? placeholder}
        aria-label={ghost ? placeholder : undefined}
        onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
        onBlur={(event) => onSave(event.target.value.trim())}
        ref={whenTaken((typed) => onSave(typed.value.trim()))}
        className={cn('peer min-w-0 flex-1 bg-transparent text-control text-foreground tabular-nums outline-none placeholder:text-muted-foreground [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none', ghost && GHOST)}
      />
      {/* Faint and slanted with the example while the field is empty: "Estimate: 45 minutes" read as a set estimate. */}
      {suffix && <span className="shrink-0 text-meta peer-placeholder-shown:text-muted-foreground peer-placeholder-shown:italic">{suffix}</span>}
    </label>
  )
  return does && !value ? <Tip label={does}>{field}</Tip> : field
}

export function Prop({ icon: Icon, alive, children, onClick, active, tint, secret, tip, named }: {
  icon?: LucideIcon
  /** Its name read out, where its words are wrapped in something (a mark for a probe) and it has a tip: the tip never takes the name's place. */
  named?: string
  /** What it does, when its short name leaves it unsaid. */
  tip?: string
  /** One of itshover's animated icons instead, for a Prop that is a button. */
  alive?: React.ComponentType<AnimatedIconProps & React.RefAttributes<AnimatedIconHandle>>
  /** Private: blurred at rest, as in any list. */
  secret?: boolean
  /** A theme colour for the icon, where the colour means something. */
  tint?: string
  children: ReactNode
  onClick?: () => void
  active?: boolean
}): React.JSX.Element {
  const Tag = onClick ? 'button' : 'div'
  const prop = (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      // Named by its own words, so its tip reads as what it does and never takes the name's place.
      aria-label={tip ? (typeof children === 'string' ? children : named) : undefined}
      data-private={secret ? '' : undefined}
      className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left ${onClick ? 'hover:bg-accent hover:text-foreground' : ''} ${active ? 'text-foreground' : ''}`}
    >
      {/* On the first line of its words, which may take two (design language, Lists and rows). */}
      <span className="flex h-[1lh] shrink-0 items-center">
        {alive
          ? <AliveIcon icon={alive} size={16} style={tint ? { color: `var(--tt-color-text-${tint})` } : undefined} />
          : Icon && <Icon className="size-4 shrink-0" style={tint ? { color: `var(--tt-color-text-${tint})` } : undefined} />}
      </span>
      {/* A long name takes a second line rather than being cut in the narrow details column. */}
      <span className={`min-w-0 line-clamp-2 hyphens-auto [overflow-wrap:break-word] ${secret ? 'private-text' : ''}`}>{children}</span>
    </Tag>
  )
  return tip ? <Tip label={tip} side="left">{prop}</Tip> : prop
}

/** Tags as Todoist draws them: a small tag glyph and the word, in a quiet colour. */
// A thought can carry six routes back to it: a row shows the first few and
// counts the rest, "+3", named in full on hover.
// The title always wins the room: the tags take at most two fifths of the
// row, a long tag ends in "…" at 10rem, and only a cut one names itself in full on hover.
// A tag shows whole or not at all: where the row has no room for it, it joins the count (at 560 wide two tags
// shrank to "#r…" and "#…"), down to the count alone, which never gives way.
/** A tag's page: in the front pane, or beside it with ⌥ held (as every row opens to the side). */
export const openTag = (tag: string, aside = false): void => {
  chime('open')
  if (aside && canSplit()) openAside('tag', tag)
  else window.api.openInHome('tag', tag)
}

export function Tags({ tags, max = 3, alone = false, go = true, mark = false }: { tags: string[]; max?: number; /** Each drawn as a tag mark and its name, as Todoist's task rows draw them, not "#name". */ mark?: boolean; /** On a line of its own (a card's meta row), not beside a title: it may take the whole line. */ alone?: boolean; /** Each word opens its tag's page; off inside a sheet or search, where leaving would lose the place. */ go?: boolean }): React.JSX.Element | null {
  const colors = useTagColors()
  const box = useRef<HTMLSpanElement>(null)
  const [cut, setCut] = useState<string[]>([])
  const shown = tags.slice(0, max)
  // How many of the shown tags have room to stand whole; the others wait unseen, out of the line, and are counted.
  const [fit, setFit] = useState(shown.length)
  // The room every shown tag takes whole (the box asks for it whatever is hidden, so it grows back when the row does),
  // and the least it takes: the count alone.
  const [room, setRoom] = useState<{ whole: number; least: number } | null>(null)
  const key = shown.join(' ')
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = (): void => {
      const words = [...el.querySelectorAll<HTMLElement>('[data-tag]')]
      const now = words.filter((one) => one.scrollWidth > one.clientWidth + 1).map((one) => one.dataset.tag!)
      setCut((was) => (was.join(' ') === now.join(' ') ? was : now))
      const widths = words.map((one) => one.offsetWidth)
      // The widest the count can be ("+N" of every tag), so a tag let in never pushes it out.
      const count = el.querySelector<HTMLElement>('[data-tags-ruler]')?.offsetWidth ?? 0
      const need = (n: number): number => widths.slice(0, n).reduce((sum, one) => sum + one, 0) + 8 * Math.max(0, n - 1) + (n < tags.length ? (n ? 8 : 0) + count : 0)
      let n = widths.length
      while (n > 0 && need(n) > el.clientWidth + 0.5) n--
      setFit(n)
      setRoom((was) => (was?.whole === need(widths.length) && was.least === need(0) ? was : { whole: need(widths.length), least: need(0) }))
    }
    // Measured by the observer, which reports once as soon as the row is laid
    // out: measured here, every row with tags laid out the page as it was drawn.
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [key, tags.length])
  if (!tags.length) return null
  const rest = tags.slice(Math.min(fit, shown.length))
  // Waiting for room: still laid out at its own width, to be measured, but unseen, unreached and out of the line.
  const away = (at: number): boolean => at >= fit
  const said = (tag: string): React.ReactNode => (mark ? <span className="flex min-w-0 items-center gap-1"><TagMark aria-hidden className="size-3 shrink-0" /><span className="truncate">{tag}</span></span> : `#${tag}`)
  return (
    // It gives way far faster than the title beside it, so the title keeps the room.
    <span ref={box} data-tags style={{ flexBasis: room?.whole, minWidth: room?.least }} className={`relative flex min-w-0 ${alone ? 'max-w-full' : 'max-w-[40%]'} shrink-[20] items-center gap-2 overflow-hidden text-xs`}>
      {shown.map((tag, at) => {
        const color = { color: `var(--tt-color-text-${tagHue(tag, colors[tag])})` }
        const hidden = away(at) ? { 'aria-hidden': true, 'data-tag-away': '' } : {}
        if (!go) {
          const word = <span key={tag} data-tag={tag} {...hidden} className={`max-w-[10rem] shrink-0 truncate ${away(at) ? 'invisible absolute' : ''}`} style={color}>{said(tag)}</span>
          return cut.includes(tag) && !away(at) ? <Tip key={tag} label={<>#{tag}</>}>{word}</Tip> : word
        }
        // A tag looks like a link, so it is one: its page, never the row it sits in,
        // and never the start of a drag. Under the pointer it lights in its own colour
        // and underlines, so it never reads as the row's own highlight.
        const hold = (event: React.SyntheticEvent): void => event.stopPropagation()
        return (
          // A rest shows the tag's card (note-preview.tsx), as a tag does everywhere.
          <span key={tag} role="button" tabIndex={away(at) ? -1 : 0} data-tag={tag} data-tag-go {...hidden} {...hoverNote('tag', tag)}
              onPointerDown={hold} onMouseDown={hold}
              onClick={(event) => (event.stopPropagation(), event.preventDefault(), openTag(tag, event.altKey))}
              onKeyDown={(event) => { if (event.key !== 'Enter' && event.key !== ' ') return; event.stopPropagation(); event.preventDefault(); openTag(tag) }}
              className={`-my-1 max-w-[10rem] shrink-0 cursor-pointer truncate rounded px-0.5 py-1 decoration-1 underline-offset-2 transition-colors duration-80 hover:bg-[color-mix(in_oklab,var(--tag-ink)_18%,transparent)] hover:underline focus-visible:bg-[color-mix(in_oklab,var(--tag-ink)_18%,transparent)] focus-visible:outline-none ${away(at) ? 'invisible absolute' : ''}`} style={{ ...color, '--tag-ink': color.color } as React.CSSProperties}>{said(tag)}</span>
        )
      })}
      {rest.length > 0 && (
        <Tip label={rest.map((tag) => `#${tag}`).join('  ')}>
          <span data-tags-more className="shrink-0 rounded-full bg-accent px-1.5 tabular-nums text-muted-foreground">+{brief(rest.length)}</span>
        </Tip>
      )}
      {/* Its number drawn from an attribute, so it is measured but is never part of the row's words. */}
      <span data-tags-ruler data-count={`+${brief(tags.length)}`} aria-hidden className="invisible absolute rounded-full px-1.5 tabular-nums after:content-[attr(data-count)]" />
    </span>
  )
}

/** Each tag's chosen colour, read once and again whenever anything changes. */
function useTagColors(): Record<string, string> {
  const meta = useLive(haligtree.tagMeta, [] as { tag: string; color: string | null }[])
  return Object.fromEntries(meta.filter((row) => row.color).map((row) => [row.tag, row.color!]))
}

/** Where the focus is: a text box, the editor, or nothing that takes letters. */
const focus = (): 'box' | 'editor' | null => {
  const active = document.activeElement as HTMLElement | null
  if (active?.isContentEditable) return 'editor'
  // A control inside a note (a meeting's time or speaker, a player's button, any block's own piece): still the note's,
  // so ⌫ there is never the list's "to the Bin" for the note around it.
  if (active?.closest('.ProseMirror')) return 'editor'
  return active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) ? 'box' : null
}
/**
 * Whether a key is going into something you are writing in, not to the page:
 * a field, the editor, or anything held over the page (Read, Details, a
 * question), whose keys the lists underneath must not act on.
 */
export const typing = (): boolean => focus() !== null || !!document.querySelector(HELD) || (!!document.activeElement?.closest('[data-beside]') && !chord)
/**
 * Something over the page that keeps its keys. A panel beside the list
 * (data-beside: a task opened from the week) is not: with it open, the page
 * keeps its keys, and with the keys in the panel a plain key stays there
 * (T, the arrows) while ⌘ or ⌃ with one (⌘Z, ⌘A), and ⌫, still reach the list.
 */
export const HELD = '[role="dialog"]:not([data-beside])'
/** Whether the key being pressed now is held with ⌘ or ⌃ (or is ⌫, which a panel has nothing to take), heard before anything else hears it. */
let chord = false
addEventListener('keydown', (event) => void (chord = event.metaKey || event.ctrlKey || event.key === 'Backspace' || event.key === 'Delete'), true)

/** Pin or unpin, and say so when the three places are full. */
export const pin = (table: 'captures' | 'nuggets', id: string, on: boolean): void =>
  void haligtree.pin(table, id, on).then(() => {
    chime(on ? 'pin' : 'unpin')
    // Unpinned by a slip: back in its place at the top with one Undo.
    if (!on) quietly(() => void haligtree.pin(table, id, true))
  })

/**
 * How a list brings a row into view, as Finder and Mail do: left still when it
 * shows already, nudged to the edge when it is the next one past it (a step
 * with ↓), and centred when it was far off (opened from a link, ⌘K, Back).
 * `top` and `bottom` are where the row is, `view` the box that scrolls.
 */
function rowPlace(top: number, bottom: number, view: { top: number; bottom: number }): 'still' | 'edge' | 'centre' {
  if (top >= view.top && bottom <= view.bottom) return 'still'
  const near = (bottom - top) * 2.5
  return bottom > view.top - near && top < view.bottom + near ? 'edge' : 'centre'
}

/**
 * A row drawn on the page, brought into view by the rule above. Measured once
 * the frame it was drawn in has been laid out (an IntersectionObserver first
 * reports then), never at once: reading where it is in the middle of opening
 * a note made the browser lay out the whole new page early, 30 to 60ms.
 */
export function showRow(row: Element | null | undefined, /** A list that was on screen already (the sidebar): even a far row is glided to, never jumped to. */ glide = false): void {
  if (!row) return
  const watch = new IntersectionObserver(() => (watch.disconnect(), row.isConnected && placeRow(row, glide)))
  watch.observe(row)
}
function placeRow(row: Element, glide: boolean): void {
  // A page being put back where it was (Back, another tab: panes.tsx) is already where you left it, open row and all.
  if (row.closest('[data-placing]')) return
  let box = row.parentElement
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
  if (!box) return
  const at = row.getBoundingClientRect()
  // Under a band held at the scroller's top (its scroll-padding, a tag's head), a row is not in view.
  const view = box.getBoundingClientRect()
  const pad = parseFloat(getComputedStyle(box).scrollPaddingTop) || 0
  const place = rowPlace(at.top, at.bottom, { top: view.top + pad, bottom: view.bottom })
  // A step to the row just past the view's edge glides there (followTo): the list jumped a row's height at each J past
  // its foot. A jump to a row far off is there at once, centred, its first frame its last.
  if (place === 'edge') followTo(box, box.scrollTop + (at.top < view.top + pad ? at.top - view.top - pad : at.bottom - view.bottom))
  else if (place === 'centre' && glide) followTo(box, box.scrollTop + (at.top + at.bottom) / 2 - (view.top + view.bottom) / 2)
  else if (place === 'centre') row.scrollIntoView({ block: 'center' })
}

/**
 * Moving through a list the way the editor moves through a document: j and k,
 * or the arrows; gg and G for the ends; Enter to open. Escape only lets go of
 * something passing, like the words in a search (onEscape): it never goes
 * back, which is ⌘['s job. Inside
 * a text box only Ctrl-J and Ctrl-K move, so typing a j is still a j, and in
 * the editor none of it: the editor has its own vim. The same
 * keys in every list in the app, which is the whole point of having one hook.
 */
/**
 * G and g g, a list's last and first row, read one way for every list: this
 * hook's and those with keys of their own (a board, the matrix, the day's
 * lines). Asked once per key, before anything else turns it away, so the
 * first g of a pair is heard; asked twice for one key (two lists listening),
 * it answers the same.
 */
const ends: { event: Event | null; said: 'first' | 'last' | null; last: string } = { event: null, said: null, last: '' }
export function listEnd(event: KeyboardEvent | React.KeyboardEvent): 'first' | 'last' | null {
  const raw = 'nativeEvent' in event ? event.nativeEvent : event
  if (ends.event === raw) return ends.said
  if (raw.key === 'Shift') return null
  const said = isKey(raw, '⇧G') ? 'last' : isKey(raw, 'G') && ends.last === 'g' ? 'first' : null
  // A finished g g starts over, so a third g is the start of the next pair.
  Object.assign(ends, { event: raw, said, last: said === 'first' ? '' : keySaid(raw) })
  return said
}

/**
 * G and g g on a page that scrolls: its foot and its top, gliding, as a list's own keys go to its last and first row.
 * Every page drawn by `Page` has it (SmoothScroll); a page with a scroller of its own (the Feed, Powers) makes the one
 * call. A list on the page that took the keys first (useListKeys, a board) keeps them: the page moves only when nothing
 * else did, read once the key has been heard by everything (the user, 25 Nov: "gg and G everywhere").
 */
export function useScrollEnds(target: HTMLElement | null | React.RefObject<HTMLElement | null>): void {
  const here = useHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typing() || !here()) return
      const end = listEnd(event)
      if (!end) return
      const box = target && 'current' in target ? target.current : target
      setTimeout(() => {
        if (event.defaultPrevented || !box?.isConnected || box.scrollHeight - box.clientHeight < 2) return
        glideTo(box, end === 'first' ? 0 : box.scrollHeight - box.clientHeight)
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [target]) // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * ⇧J and ⇧K, as ⇧↓ and ⇧↑ (Finder, Mail): a step down (1) or up (-1) that picks the row reached too, growing or
 * shrinking the run from where it started (lib/pick-range.ts). 0 for any other key. Every list that picks reads it here.
 */
export const pickStep = (event: KeyboardEvent): 1 | -1 | 0 => {
  if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return 0
  const key = keySaid(event).toLowerCase()
  return key === 'arrowdown' || key === 'j' ? 1 : key === 'arrowup' || key === 'k' ? -1 : 0
}

export function useListKeys(count: number, { onOpen, onEscape, enabled = true, opened = -1, onExtend, across = 1, upDown }: {
  onOpen?: (index: number) => void
  /** Where ↑ and ↓ go from a row, where lines are not all `across` long (a grid cut into months): by `across` otherwise. */
  upDown?: (at: number, by: 1 | -1) => number
  /** Rows side by side on a line (a two-column page): ↑ ↓ go to the one above or under, ← → to the one beside. */
  across?: number
  /** ⇧↑ ⇧↓ (⇧K ⇧J): the cursor moved from one row to the next, for picking a run (lib/pick-range.ts). */
  onExtend?: (from: number, to: number) => void
  onEscape?: () => void
  enabled?: boolean
  /**
   * Where the note open beside the list sits in it, or -1. The cursor follows
   * it however it was opened (a click, ↓ over the note, a tag page's link), so
   * ⌫, ↵ and the row menu's other keys act on the one you see open.
   */
  opened?: number
}): [number, (index: number) => void] {
  // -1 until a key is pressed: the ring belongs to the keyboard, so a list you
  // only ever click never shows one.
  const [at, setAt] = useState(-1)
  const latest = useRef({ count, onOpen, onEscape, onExtend, at, across, upDown, opened })
  latest.current = { count, onOpen, onEscape, onExtend, at, across, upDown, opened }
  useEffect(() => setAt((index) => Math.min(index, Math.max(0, count - 1))), [count])
  // Taken in the same draw the open row's place changes, never a draw later: in between, the cursor stood on the row
  // after it, and the list was scrolled there.
  const [wasOpened, setWasOpened] = useState(opened)
  if (opened !== wasOpened) {
    setWasOpened(opened)
    if (opened >= 0) setAt(opened)
  }
  // Split, each pane's list has its own cursor, and only the front one's moves.
  const pane = usePane()
  const here = useListHere()
  // The row the cursor is on stays in view. Rows mark themselves with
  // data-cursor, since a ref on an animated row is only read once.
  // Only when the cursor goes to another row: the same row at a new place (one above it ticked off or let go) is
  // where it was, and the list stays where you left it (22 Nov: ticking a task scrolled Tasks to the open one below).
  const shownRow = useRef<{ row: Element | null; id: string | null }>({ row: null, id: null })
  useEffect(() => {
    if (at < 0) return
    const row = document.querySelector(pane ? `[data-pane="${pane}"] [data-cursor]` : '[data-cursor]')
    const id = row?.getAttribute('data-id') ?? null
    const was = shownRow.current.row
    const same = !!row && (row === was || (!!id && id === shownRow.current.id))
    if (row) shownRow.current = { row, id }
    if (!same) showRow(row)
    // The focus on the row the keyboard left (a row clicked, or ⌃⌥J from the note) goes with it to the next: one row
    // wears the keyboard's place, and ↵ there is that row's.
    if (row && was && row !== was && document.activeElement === keyRow(was)) keyRow(row)?.focus({ preventScroll: true })
  }, [at]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!enabled) return
    const onKey = (event: KeyboardEvent): void => {
      const { count, onOpen, onEscape, onExtend, at, across, upDown, opened } = latest.current
      // A key something in front already took, like search over this list.
      if (event.defaultPrevented || !here()) return
      // The editor has its own vim, and its menus their own Ctrl-J and K.
      if (focus() === 'editor') return
      const inBox = focus() === 'box'
      const chord = event.ctrlKey && !event.metaKey
      const move = (to: number): void => {
        event.preventDefault()
        setAt(Math.max(0, Math.min(count - 1, to)))
        // The arrows took the keys, so the list has them now: a button clicked a moment before (a sort chip) lets go,
        // or the next Enter would press it again instead of opening the row the cursor is on. A field keeps its caret.
        const held = document.activeElement
        if (!inBox && held instanceof HTMLButtonElement && !held.closest('[data-row], [data-cursor]')) held.blur()
      }
      if (event.metaKey || event.altKey) return
      const by = pickStep(event)
      if (by && !inBox && onExtend && count) {
        const to = at < 0 ? 0 : Math.max(0, Math.min(count - 1, at + by))
        move(to)
        return onExtend(at < 0 ? to : at, to)
      }
      if (isKey(event, '⌃J') || (!inBox && !chord && (isKey(event, 'J') || event.key === 'ArrowDown'))) return move(at < 0 ? 0 : upDown ? upDown(at, 1) : at + across)
      if (isKey(event, '⌃K') || (!inBox && !chord && (isKey(event, 'K') || event.key === 'ArrowUp'))) return move(upDown && at >= 0 ? upDown(at, -1) : at - across)
      if (inBox) return
      if (across > 1 && !chord && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) return move(at < 0 ? 0 : at + (event.key === 'ArrowRight' ? 1 : -1))
      const end = listEnd(event)
      if (end) return move(end === 'last' ? count - 1 : 0)
      // Enter on a button or field reached with Tab is that control's own,
      // unless it is one of the rows.
      const held = document.activeElement
      const control = held instanceof HTMLElement && held.matches('button, a[href], input, textarea, select, [role="button"], [contenteditable="true"]') && !held.closest('[data-row], [data-cursor]')
      if (event.key === 'Enter' && onOpen && at >= 0 && at < count && !control) {
        event.preventDefault()
        // On the row of the one open beside the list, ↵ goes into its words, the caret where it was left: opening it
        // again did nothing (Stepper's ⌃⌥J brings the keyboard out to the list, and this takes it back).
        if (at === opened && intoOpen(pane)) return
        onOpen(at)
      }
      if (event.key === 'Escape' && onEscape) onEscape()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])

  return [at, setAt]
}

/** The part of the keyboard's row that takes the focus: the row itself, or the row's button inside a line drawn round it (a task's). */
const keyRow = (row: Element | null | undefined): HTMLElement | null =>
  !(row instanceof HTMLElement) ? null : row.matches('button, [tabindex]') ? row : (row.querySelector<HTMLElement>('[data-row]') ?? row)

/** The caret into the words of what is open beside the list (a note's, a task's), where it was left: false with none. */
function intoOpen(pane: string | null): boolean {
  const page = (pane ? document.querySelector(`[data-pane="${pane}"]`) : document)?.querySelector('.note-pane[data-open]')
  const words = page?.querySelector<HTMLElement & { editor?: { commands: { focus: (at: null, options: { scrollIntoView: boolean }) => boolean } } }>('.tiptap.ProseMirror[contenteditable="true"]')
  if (!words) return false
  if (words.editor) words.editor.commands.focus(null, { scrollIntoView: false })
  else words.focus({ preventScroll: true })
  return true
}

/**
 * Escape in a note, once nothing else wants it, lets go of the note: the
 * editor gives up the keys, and the page stays where it is. Vim's insert or
 * visual mode, selected words, a menu or the find bar each take an Escape
 * first, one per press. The editor marks every Escape as handled, so whether
 * it is free is read on the way down, before the editor sees it.
 *
 * A field of one line the same: an Escape nothing else took lets go of it, its
 * words left as they are, so the page's own keys answer again. The add-a-task
 * field kept them: A for the next task was typed into the name (22 Dec).
 */
export function useEscapeLeavesEditor(): void {
  useEffect(() => {
    let free = false
    const before = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      const editor = (event.target as Element | null)?.closest?.('.ProseMirror')
      // With Vim on, Escape stays in the note, as in vim and Obsidian (18 Nov): only with Vim off does it let go.
      free = !!editor && !editor.hasAttribute('data-vim-mode') && (window.getSelection()?.isCollapsed ?? true) &&
        !layerOpen('.tiptap-find-bar:not([inert])') && !caretTakesEscape()
    }
    const after = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      const held = document.activeElement
      const field = !event.defaultPrevented && held === event.target && !!held?.matches('input, textarea') && !held.closest('.ProseMirror')
      if (held instanceof HTMLElement && (field || (free && held.closest('.ProseMirror')))) held.blur()
      free = false
    }
    window.addEventListener('keydown', before, true)
    window.addEventListener('keydown', after)
    return () => {
      window.removeEventListener('keydown', before, true)
      window.removeEventListener('keydown', after)
    }
  }, [])
}

/**
 * A list's top bar, set above the scrolling area rather than in it: blur
 * behind a sticky bar does not reach through this window, so rows scrolled
 * under it showed through. A panel offers the place (StripSlot); without one
 * the bar sits where it is written.
 */
export const StripSlot = createContext<HTMLElement | null>(null)
export function Strip({ className, children }: { className?: string; children: ReactNode }): React.JSX.Element {
  const slot = useContext(StripSlot)
  const bar = <div className={className}>{children}</div>
  return slot ? createPortal(bar, slot) : bar
}

/** One next step a toast can offer beside its undo, with a key: Q, for a question. */
type ToastAction = { label: string; key: string; run: () => void }
/** What a toast means, so its colour and mark say it too: done, only news, careful, or not done. */
type ToastTone = 'success' | 'info' | 'warning' | 'error'
/** What a toast tells of (a card made, a gem kept, the Bin), so its words open it. `title` lets its menu copy a link. */
export type Made = { type: string; id: string; title?: string; /** Where in it to land: the ids a Bin toast moved there. */ at?: string }
/**
 * Say what an action did, briefly, with a way back. The answer to "did that
 * work?" and the plan's undo-everywhere in one: three seconds, then gone.
 * Given what it made, a click on the words opens that, as a row's click does.
 */
/**
 * Something was just undone (a notice's Undo, ⌘Z). A list holding a dropped order until its save is read back
 * (sortable.tsx `useLetGoOnUndo`) lets go of it: undone before that read was shown, the order read back is the one
 * from before the drop, the same as the list already had, so the list never changed and the drop stayed drawn.
 */
const undone = (): void => void window.dispatchEvent(new CustomEvent('haligtree:undone'))

export const toast = (text: string, undo?: () => void, tone: ToastTone = 'success', action?: ToastAction, made?: Made): void => {
  beam(tone)
  window.dispatchEvent(new CustomEvent('haligtree:toast', { detail: { text, undo, tone, action, made } }))
}

/**
 * When a field or a note was last changed, so ⌘Z knows whose undo it is: a notice's, while nothing was changed since it
 * came up; else the field's own. Every change of a note counts, however it was made (keys, the toolbar, a menu, a
 * checkbox: the editor tells `edited`), and any key in a field: guessing "changed" when it was not only leaves ⌘Z with
 * the field, which is the safe way to be wrong. Keys alone missed a toolbar bold, so ⌘Z after one took a note back out of
 * the Bin instead (12 Dec).
 */
let lastEdit = 0
export const edited = (): void => void (lastEdit = Date.now())

/**
 * News of something done earlier, not by what you just did (a one-time move made as the book opened): said like any
 * notice, but it never takes the place of one whose Undo is up. It waits for that one to go, so the newest act's Undo
 * is the one in sight (19 Nov: the folders' news hid a recording's "4 speakers, not 8" and its Undo).
 */
export const news = (text: string, undo?: () => void, tone: ToastTone = 'info', action?: ToastAction): void => {
  window.dispatchEvent(new CustomEvent('haligtree:toast', { detail: { text, undo, tone, action, news: true } }))
}

/** A notice with Undo for a change still being saved: said at once, so a quick ⌘Z takes back this change and not the one
 *  before; its Undo waits for the save first. */
export const sayNow = (saved: Promise<unknown>, text: string, undo: () => void, tone?: ToastTone): void => toast(text, () => void saved.then(undo), tone)

/** Open what a toast made: in the main window's page, or to the side (⌥-click), as rows open. */
const openMade = (made: Made, aside = false): void => {
  if (aside && canSplit()) return openAside(made.type, made.id)
  window.api.openInHome(made.type, made.id, made.at)
}
/** A toast's right click: the lines every row's menu has for opening it, from the same helpers. */
const madeMenu = (made: Made, done: () => void): RowItem[] => {
  const page = made.type === 'view'
  const aside = asideItem(made.type, made.id)
  const link = !page && made.title ? copyLinkItem(made.type === 'capture' ? made.id : `${made.type}:${made.id}`, made.title) : null
  // Chosen, a line has done what the toast was for: it goes.
  return [
    { label: 'Open', run: () => (done(), openMade(made)) },
    aside && { ...aside, run: () => (done(), aside.run()) },
    // A person, a tag or a task is a page in the main window, with no window of its own.
    !page && !['task', 'person', 'character', 'tag', 'event', 'day', 'pdf', 'web'].includes(made.type) && windowRow(() => (done(), openApart(made.type, made.id)), smallHolds(made.type) && made.type !== 'task' ? () => (done(), openSmall(made.type, made.id)) : null, {}),
    link && link !== 'separator' && { ...link, run: () => (done(), link.run()) }
  ]
}

/**
 * A change you can already see (a row moved, a tick, a panel shown): no toast
 * to read, but ⌘Z still takes it back for a little while, as a toast's Undo would.
 */
/** A thing a step of ⌘Z would put back: a note (`capture`), a gem, page or card (`nugget`), a `task`, a thought (`gloss`). */
type Stamped = { type: string; id: string }
/**
 * An Undo that puts back a whole old copy of these things (their words, a task's every field). Once it is held out
 * of sight for ⌘Z, the step is dropped if any of them changes since: ⌘Z then says "Changed since; nothing undone"
 * rather than writing the old copy over newer words. Undone while its notice is up, it runs as it is.
 * `saving`: the change itself, offered for ⌘Z before it has answered (as `undoably` is): the things are noted once it has,
 * so its own save is never taken for a change since.
 */
export const guarded = (things: Stamped[], undo: () => void, saving?: Promise<unknown>): (() => void) => Object.assign(() => undo(), { things, saving })
const guardOf = (undo: () => void): { things?: Stamped[]; saving?: Promise<unknown> } => undo as (() => void) & { things?: Stamped[]; saving?: Promise<unknown> }
/** How each thing stands now, as one string to compare (main/haligtree.ts `undo:stamps`). */
const stampsOf = (things: Stamped[]): Promise<string> => call<(string | null)[]>('undo:stamps', things).then((all) => all.join('|'), () => '')

export const quietly = (undo?: () => void): void => {
  if (undo) window.dispatchEvent(new CustomEvent('haligtree:undoable', { detail: { undo } }))
}
/**
 * A change still being saved, its undo there for ⌘Z at once: the undo waits for the save itself, and is told what it
 * gave. Offered only once the save had answered, a ⌘Z pressed before that took back the change before this one.
 */
export const undoably = <T,>(saving: Promise<T>, undo: (gave: T) => void): Promise<T> => (quietly(() => void saving.then(undo)), saving)

// What the editor says it did (a copy, from its own menus), said the app's way.
addEventListener('haligtree:said', (event) => {
  const { text, ok, made, cue, undo } = (event as CustomEvent<{ text: string; ok: boolean; made?: Made; cue?: Cue; undo?: () => void }>).detail
  // One sound: the one the act names (lib/host.ts `said`), else a copy's or a refusal's.
  chime(cue ?? (ok ? 'copy' : 'nope'))
  toast(text, undo, ok ? 'success' : 'error', undefined, made)
})

/** The toast up now goes: what it offered to take back was taken back another way. Given its words, only while those
 *  are the words shown (a newer notice that took its place stays). */
export const untoast = (text?: string): void => void window.dispatchEvent(new CustomEvent('haligtree:untoast', { detail: text ? { text } : null }))

/**
 * A real wait said in words: an orb chip where toasts come up, for as long as
 * the work takes. For work started from a menu, with no button to hold it.
 * Given the job's name (main/jobs.ts), the chip carries “Stop”.
 */
export async function waiting<T>(label: string, state: OrbState, work: Promise<T>, job?: string): Promise<T> {
  window.dispatchEvent(new CustomEvent('haligtree:wait', { detail: { label, state, job } }))
  // The beam turns with it: the window's edge says so as well as the chip.
  const end = startWorking()
  try {
    return await work
  } finally {
    end()
    window.dispatchEvent(new CustomEvent('haligtree:wait', { detail: null }))
  }
}

/** “Stop” on a long job (main/jobs.ts): it takes back what it wrote, and its caller says “Stopped”. */
export const stopJob = (name: string): void => void window.api.haligtree('job-stop', name)

/** Give a gem its question, so review can test it: asked in place. */
export const askQuestion = (id: string): Promise<void> =>
  ask('The question it answers, for review', 'A question this answers', { action: 'Test me on it' }).then((prompt) => {
    if (prompt) void haligtree.saveItem(id, { prompt }).then(() => toast('Now tested: it will come up in review'))
  })

/**
 * Say why something was not done, with the "not allowed" sound: amber for a
 * request that cannot be done as asked, red only when something failed.
 */
export const refuse = (text: string, tone: ToastTone = 'warning'): void => {
  chime('nope')
  toast(text, undefined, tone)
}

/**
 * The microphone could not be used, said plainly, with the way to the Mac's Privacy › Microphone page (S): every
 * place that starts recording (talk to type, "/ Dictate", a voice note) says it this one way. `denied`: macOS said
 * no; else no microphone answered at all.
 */
export const refuseMic = (denied: boolean): void => {
  chime('nope')
  toast(denied ? `${APP_NAME} may not use the microphone. Allow it in System Settings › Privacy & Security › Microphone` : 'No microphone found. Connect one, or check it is allowed in System Settings › Privacy & Security › Microphone', undefined, 'warning', { label: 'Open Microphone settings', key: 'S', run: () => void window.api.haligtree('mic:privacy') })
}

/**
 * A recording that held no sound at all (the Mac let the microphone open but gave it nothing: not allowed for this
 * app, muted, or the wrong input): said, with the way to the same settings page, and the empty file is not kept.
 */
export const refuseSilence = (): void => {
  chime('nope')
  // Said as what was checked (the owner's mute recordings, 12 Dec): the permission when macOS withholds the microphone,
  // which from source is the terminal's to give, never the app's; else the input chosen in Sound.
  void call<{ mic: string; source: boolean }>('permissions:mic').catch(() => null).then((read) => {
    const who = read?.source ? 'the terminal you started it from' : APP_NAME
    toast(read && read.mic !== 'granted'
      ? `Nothing was heard: macOS does not let ${who} use the microphone. Turn it on in System Settings › Privacy & Security › Microphone`
      : 'Nothing was heard, so the recording was not kept. The input chosen in System Settings › Sound may be muted or the wrong one', undefined, 'warning')
  })
}

/**
 * Why a save failed, in plain words, from the error the main process sent
 * back: the database's own wording means nothing to someone writing a note,
 * so the common ones say what to do instead. `button`: a "Try again" button
 * stands beside the words, so they do not say it too.
 */
export const whyFailed = (error: unknown, button = false): string => {
  // The channel's name ('haligtree:books:order') holds colons of its own: the whole quoted name is taken off, never up to its first colon.
  const raw = String((error as Error | undefined)?.message ?? error ?? '').replace(/^Error invoking remote method(?: '[^']*')?:\s*(?:\w*Error:\s*)?/, '').split('\n')[0].trim()
  if (/database is not open|database connection is not open/i.test(raw)) return `the book was closing just then${button ? '' : '. Open it again, then try again'}`
  // A file or folder of the Mac's, named: the vault a link looks in, a backup folder. Never taken for the app's own.
  const shut = /\b(?:EACCES|EPERM)\b.*?'([^']+)'/.exec(raw)?.[1]
  if (shut) return `your Mac does not let ${APP_NAME} use ${shut.replace(/^\/Users\/[^/]+/, '~')}. Check its permissions in Finder, then try again`
  if (/disk is full|SQLITE_FULL|ENOSPC/i.test(raw)) return 'your disk is full. Free up some space, then try again'
  if (/locked|busy/i.test(raw)) return `your notes were busy for a moment${button ? '' : '. Try again'}`
  // A write that would give two of the book's records one name ("UNIQUE constraint failed: picture_looks.name", the owner, 19 Dec): SQLite turns it down whole.
  if (/UNIQUE constraint failed/i.test(raw)) return `two records in your book would have had the same name, so that change was not kept${button ? '' : `. Try again, and restart ${APP_NAME} if it keeps happening`}`
  if (/readonly|read-only|EACCES|EPERM/i.test(raw)) return `${APP_NAME} is not allowed to write to its folder. Check its permissions in Finder, then try again`
  return `${raw || 'something went wrong'}. ${button ? 'If it keeps happening, restart' : 'Try again, and restart'} ${APP_NAME}${button ? '' : ' if it keeps happening'}`
}

// A page's read that failed (lib/haligtree.ts `useLive`): said, with a way to ask again, never a page left waiting in
// silence (the user, 15 Nov 2026: "why is this hanging?").
window.addEventListener('mf-read-failed', (event) => {
  const { error, again } = (event as CustomEvent<{ error: unknown; again: () => void }>).detail
  toast(`Part of this window could not be read: ${whyFailed(error, true)}`, undefined, 'warning', { label: 'Try again', key: 'T', run: again })
})

/** How a question is asked: the field it needs, a guess, its ways out, the word on its button, and what opened it. */
export type AskOptions = {
  /** A tag ("#" drawn in the field), or a name typed before (completes as you type). */
  field?: 'attribution' | 'medium'
  /** A guess already in the field, offered, never kept unasked. */
  initial?: string
  /** Its label ("Keep it without"): the line is asked for, never forced; it resolves to ''. */
  skip?: string
  /** One more way out ("Not a quote"): it runs, and the question resolves to null. */
  instead?: { label: string; run: () => void }
  /** One more way on with the words written ("Keep the answer as a note"): it runs with them, and the question resolves to null. */
  also?: { label: string; run: (words: string) => void }
  /** The primary button, naming what it does: "Make deck", "Tag 3", "Rename". */
  action: string
  /** What opened it, when the caller knows better than the last press (a row, a button). */
  at?: Element | null
}

/**
 * A question that needs a line from you before something can go on. Asked in a
 * small sheet that grows out of what opened it (the row right-clicked, the
 * button pressed), or, opened by a key, just under the window's top: the page
 * stays as it is behind it. Its button says what it does; Enter does the same,
 * Esc or a click away lets it go. Resolves to the words, or null.
 */
export const ask = (question: string, placeholder: string, options: AskOptions): Promise<string | null> =>
  new Promise((answer) => void window.dispatchEvent(new CustomEvent('haligtree:ask', { detail: { question, placeholder, ...options, at: options.at ?? opener(), review: inReview(options.at), answer } })))

/**
 * What a sheet grows out of: the last thing pressed outside a menu (a row
 * right-clicked, a button), as its row or button; a key pressed since means it
 * was asked by keys (⌘K), and the sheet sits under the window's top instead.
 */
let pressed: { el: Element; x: number; y: number } | null = null
/**
 * Where the last question hung, kept until something outside the sheets is pressed or keyed: the questions of one act
 * ("The work's title", then "Who wrote it?") all hang there. Looked for afresh, the second opened by keys flew from the
 * line being written to the window's top, over the note's first words (22 Dec).
 */
let hung: DOMRect | null | undefined
const ASIDE = '[role="menu"], [data-ask], [data-sure]'
if (typeof window !== 'undefined') {
  const press = (event: PointerEvent | MouseEvent): void => {
    const el = event.target instanceof Element ? event.target : null
    // A line of ⌘K's clicked is asked by ⌘K, as by its ↵: with the search gone, “New question” hung from the empty spot
    // its line had stood on, over the sidebar's edge (24 Dec).
    if (el?.closest('[data-search-over]')) return void ((pressed = null), (hung = undefined))
    if (el && !el.closest(ASIDE)) (pressed = { el, x: event.clientX, y: event.clientY }), (hung = undefined)
  }
  window.addEventListener('pointerdown', press, true)
  window.addEventListener('contextmenu', press, true)
  window.addEventListener('keydown', (event) => {
    if (!(event.target instanceof Element && event.target.closest(ASIDE))) (pressed = null), (hung = undefined)
  }, true)
}
/** Asked from Review: the sheet wears Review's finish (its satin metal), as Review's own cards do. */
const inReview = (at?: Element | null): boolean => !!(at ?? pressed?.el)?.closest('[data-review-page]')
const PRESSABLE = 'button, [role="button"], [role="row"], [data-row-menu], [data-side-row], [data-pick], li, label'
/**
 * Asked by keys while writing (a "/" command, a key in a note): the caret's line, so the sheet opens from where the
 * words are being written. Hung under the window's top instead, "/Math"'s sheet stood over the heading above the line
 * (editor-walk frames, 18 Dec). Not writing (⌘K, a list): null, under the window's top as before.
 */
function writingAt(): DOMRect | null {
  const writing = document.activeElement
  const picked = window.getSelection()
  if (!(writing instanceof HTMLElement) || !writing.isContentEditable || !picked?.rangeCount) return null
  const box = picked.getRangeAt(0).getBoundingClientRect()
  if (box.height > 0) return box
  const line = picked.anchorNode instanceof Element ? picked.anchorNode : picked.anchorNode?.parentElement
  return line?.getBoundingClientRect() ?? null
}

/** The box a sheet hangs from: the pressed row or button, or the point pressed when that is a page-sized thing (the writing, a long list). */
function place(): DOMRect | null {
  if (!pressed) return writingAt()
  const { el, x, y } = pressed
  const host = el.closest(PRESSABLE) ?? el
  const box = host.isConnected ? host.getBoundingClientRect() : null
  return box && box.height > 0 && box.height <= 280 ? box : new DOMRect(x, y, 0, 0)
}
const opener = (): DOMRect | null => (hung === undefined ? (hung = place()) : hung)

/** The app's own field (ui/input.tsx's frame, as hash-field.tsx's INPUT_FRAME), the one Tasks and Settings type in, its words at ⌘K's size (14px): a line you write, not small grey type. */
const ASK_FIELD = `min-w-0 rounded-md border border-input bg-input/20 px-2 py-0.5 transition-colors focus-within:border-foreground/25 dark:bg-input/30 h-7 w-full text-body text-foreground placeholder:text-muted-foreground [&_input]:placeholder:text-muted-foreground`

/**
 * The question said at the app's own size: its question as a short bold line, what led to it as a quiet line under.
 * "A line in your own words, beside it. What does it say to you?" is "What does it say to you?" over the rest.
 */
export const askParts = (question: string): { title: string; hint: string } => {
  const sentences = question.match(/[^.?!]+[.?!]?/g)?.map((one) => one.trim()).filter(Boolean) ?? [question]
  const at = sentences.findIndex((one) => one.endsWith('?'))
  if (at < 0 || sentences.length < 2) return { title: question, hint: '' }
  return { title: sentences[at], hint: sentences.filter((_, i) => i !== at).join(' ') }
}

/**
 * The one sheet a question or a yes-or-no is asked in: the floating material
 * at a card's corners, hung from what opened it (or under the window's top),
 * no dimming. A heading line and a quiet line, what it holds, then the ways
 * out on the left and Cancel and the one button that says what it does on the
 * right. Esc, a click away or Cancel lets it go.
 */
function AskSheet({ at, review, label, onLeave, children, ...rest }: { at: Element | DOMRect | null; review: boolean; label: string; onLeave: () => void; children: ReactNode } & React.ComponentProps<'div'>): React.JSX.Element {
  // Opened by keys: just under the window's top, in the middle, as ⌘K sits.
  const anchor = { current: { getBoundingClientRect: () => (at instanceof Element ? at.getBoundingClientRect() : at ?? new DOMRect(window.innerWidth / 2, Math.round(window.innerHeight * 0.18), 0, 0)) } }
  return (
    <Popover open onOpenChange={(open) => !open && onLeave()}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent side="bottom" align={at ? 'start' : 'center'} sideOffset={8} collisionPadding={FLOAT_ROOM} aria-label={label} data-finish-sheet={review || undefined} {...rest}
        // The field takes the focus, not the sheet; a menu closing never takes it back (quietClose).
        onOpenAutoFocus={(event) => { event.preventDefault(); (event.currentTarget as HTMLElement).querySelector<HTMLElement>('input, [data-sure-yes], [data-hold]')?.focus() }}
        // Only a press outside, Esc or Cancel lets it go: the menu that opened it still moves the focus about as it closes.
        onFocusOutside={(event) => event.preventDefault()}
        className="z-[80] w-[min(22rem,calc(100vw-1.5rem))] gap-3 rounded-xl p-3.5 text-control">
        {children}
      </PopoverContent>
    </Popover>
  )
}

/**
 * A sheet's heading: its question at the words' own size in semibold (a heavier, larger line stacked over a bare field
 * read as a web form's label, the user, 22 Nov: "looks like a first draft"), and the quiet line that led to it.
 */
function AskHead({ title, hint }: { title: string; hint?: ReactNode }): React.JSX.Element {
  return (
    <div className="grid gap-0.5">
      <h2 data-ask-title className="text-body font-semibold text-balance text-foreground">{title}</h2>
      {hint && <p data-ask-hint className="text-control text-pretty text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">{hint}</p>}
    </div>
  )
}

/**
 * A button's key, drawn quietly after its word: no cap of its own (a grey cap glued to the word read as part of the
 * label, "Cancel Esc"), the button's own ink at half strength, kept apart by a little room. Read aloud as the key.
 */
export function AskKey({ children, label }: { children: ReactNode; label: string }): React.JSX.Element {
  return <kbd data-ask-key aria-label={label} className="ml-1 font-sans text-key font-normal text-[color-mix(in_oklab,currentColor_65%,var(--background))]">{children}</kbd>
}

/**
 * A sheet's foot: other ways out on the left, Cancel and the one button on the right, each its word then its key.
 * The button in the accent, its ink picked for 4.5:1 or more on it (assets/main.css --primary-foreground), at full
 * strength under the pointer too: a fill gone pale on hover took the words' contrast with it.
 */
function AskFoot({ go, no = 'Cancel', ready = true, danger = false, held, onGo, onCancel, children }: { go: string; /** The way out's own word ("Keep"), Cancel unless said. */ no?: string; ready?: boolean; /** Deleting: the button in the red tint every destructive action wears, never the accent. */ danger?: boolean; /** The button is held, not pressed (hold-button.tsx): its words once held. */ held?: string; onGo: () => void; onCancel: () => void; children?: ReactNode }): React.JSX.Element {
  return (
    <div data-ask-keys className="flex flex-wrap items-center gap-1 pt-0.5">
      {children}
      <span className="flex-1" />
      <Button type="button" variant="ghost" size="sm" data-ask-cancel className="cursor-pointer text-(--mf-muted-strong) hover:text-foreground" onClick={onCancel}>{no}<AskKey label="Escape">Esc</AskKey></Button>
      {held ? <HoldButton variant="destructive" done={held} onHold={onGo}>{go}</HoldButton> : <Button type="button" size="sm" variant={danger ? 'destructive' : 'default'} data-ask-go data-sure-yes="" disabled={!ready} className={`cursor-pointer ${danger ? '' : 'hover:bg-primary hover:brightness-110'}`} onClick={onGo}>{go}<AskKey label="Return">↵</AskKey></Button>}
    </div>
  )
}

type Asked = AskOptions & { question: string; placeholder: string; at: Element | DOMRect | null; review: boolean; answer: (words: string | null) => void }

function Asker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<Asked | null>(null)
  const [words, setWords] = useState('')
  useEffect(() => {
    const onAsk = (event: Event): void => {
      const detail = (event as CustomEvent<Asked>).detail
      chime('open')
      setWords(detail.initial ?? '')
      setAsked(detail)
    }
    window.addEventListener('haligtree:ask', onAsk)
    return () => window.removeEventListener('haligtree:ask', onAsk)
  }, [])
  if (!asked) return null
  const done = (said: string | null): void => {
    if (said?.trim()) chime('tap')
    // Optional, nothing written is an answer (kept without); Escape still is not.
    asked.answer(said?.trim() || (asked.skip && said !== null ? '' : null))
    setAsked(null)
  }
  const go = (): void => done(words)
  const keys = (event: React.KeyboardEvent): void => {
    event.stopPropagation()
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) (event.preventDefault(), go())
  }
  const { title, hint } = askParts(asked.question)
  return (
    <AskSheet at={asked.at} review={asked.review} label={asked.question} onLeave={() => done(null)} data-ask="">
      <AskHead title={title} hint={hint} />
      {asked.field ? (
        // Who said it before, completing as you type: it gets quicker with use.
        <Remembered data-ask-field field={asked.field} value={words} onChange={setWords} placeholder={asked.placeholder} className={ASK_FIELD} onKeyDown={keys} />
      ) : (
        <input data-ask-field className={ASK_FIELD} placeholder={asked.placeholder} value={words} onChange={(event) => setWords(event.target.value)} onKeyDown={keys} />
      )}
      <AskFoot go={asked.action} ready={!!words.trim() || !!asked.skip} onGo={go} onCancel={() => done(null)}>
        {asked.skip && <Button type="button" variant="ghost" size="sm" data-ask-skip className="-ml-1 cursor-pointer text-muted-foreground" onClick={() => done('')}>{asked.skip}</Button>}
        {asked.instead && <Button type="button" variant="ghost" size="sm" data-ask-instead className="cursor-pointer text-muted-foreground" onClick={() => { const run = asked.instead!.run; done(null); run() }}>{asked.instead.label}</Button>}
        {asked.also && <Button type="button" variant="ghost" size="sm" data-ask-also disabled={!words.trim()} className="cursor-pointer text-muted-foreground" onClick={() => { const run = asked.also!.run; const said = words.trim(); done(null); run(said) }}>{asked.also.label}</Button>}
      </AskFoot>
    </AskSheet>
  )
}

/**
 * A thing's name changed where its name is shown, as Finder renames a file: a field stands over the name in the row
 * (or the link) that was right-clicked, in its own type, the words picked so typing replaces them. Enter or a click
 * away keeps, Esc leaves it as it was. Never a box with a title over a field (the user, 22 Nov: "I still hate these
 * forms"). `at`: the thing whose name it is, when the caller knows it (a link in the writing); else what was last
 * pressed. Resolves to the new name, or null when it is unchanged or left.
 */
export const renameHere = (title: string, label: string, at?: Element | null): Promise<string | null> =>
  new Promise((answer) => void window.dispatchEvent(new CustomEvent('haligtree:rename-here', { detail: { title, label, at: at ?? pressed?.el ?? null, answer } })))

/** The innermost thing in `host` that shows just these words (the row's name, not the whole row), a tag's with its "#" too. */
const wordsIn = (host: Element, title: string): Element | null => {
  const is = (el: Element): boolean => { const said = el.textContent?.trim() ?? ''; return said === title.trim() || said === `#${title.trim()}` }
  let found: Element | null = null
  // In the page's order a thing inside comes after what holds it: the last to match is the innermost.
  for (const el of host.querySelectorAll('*')) if (is(el) && el.getBoundingClientRect().width > 0) found = el
  return found ?? (is(host) ? host : null)
}

type Renaming = { title: string; label: string; answer: (name: string | null) => void; place: React.CSSProperties; font: string }

function RenameHere(): React.JSX.Element | null {
  const [now, setNow] = useState<Renaming | null>(null)
  useEffect(() => {
    const on = (event: Event): void => {
      const { title, label, at, answer } = (event as CustomEvent<{ title: string; label: string; at: Element | null; answer: (name: string | null) => void }>).detail
      const host = at?.isConnected ? (at.closest('[data-row-menu], [data-side-row], [role="row"], [role="button"], button, li, a') ?? at) : null
      const words = host && host.getBoundingClientRect().height <= 280 ? wordsIn(host, title) : null
      const box = words?.getBoundingClientRect()
      const room = host?.getBoundingClientRect()
      // Up to whatever is pressed beside the name in its row (a recording's player), never over it.
      const beside = box && host ? [...host.querySelectorAll('button, a, [role="button"]')].map((one) => one.getBoundingClientRect()).filter((one) => one.width && one.left >= box.right && one.top < box.bottom && one.bottom > box.top).map((one) => one.left - 8) : []
      // Over the name where it is; with no name on show to stand over (asked by keys), under the window's top, as ⌘K sits.
      const place: React.CSSProperties = box && room
        ? { left: box.left - 4, top: box.top + box.height / 2 - 14, width: Math.min(window.innerWidth - box.left - 8, Math.max(180, Math.min(room.right, ...beside) - box.left)) }
        : { left: window.innerWidth / 2 - 170, top: Math.round(window.innerHeight * 0.18), width: 340 }
      chime('open')
      setNow({ title, label, answer, place, font: words ? faceOf(words) : '' })
    }
    window.addEventListener('haligtree:rename-here', on)
    return () => window.removeEventListener('haligtree:rename-here', on)
  }, [])
  if (!now) return null
  return (
    <span data-rename-here data-takes-keys className="fixed z-[80] flex h-7 items-center" style={now.place}>
      {/* The menu "Rename…" was picked in is still fading out: its row slides from under the pointer, and the menu takes
          the focus as it leaves, which ended the name the moment it opened. Focus given to that closing menu comes back. */}
      <NameInPlace initial={now.title} placeholder={now.title} label={now.label} style={now.font ? { font: now.font } : undefined}
        keepWithin='[role="menu"][data-state="closed"]'
        className="h-7 w-full rounded-md bg-popover px-1 text-body text-foreground shadow-(--mf-shadow-control) outline-none ring-1 ring-ring/45 placeholder:text-muted-foreground"
        onDone={(words) => {
          const name = words && words !== now.title ? words : null
          if (name) chime('tap')
          now.answer(name)
          setNow(null)
        }} />
    </span>
  )
}

/** A yes or no, asked in the same sheet as a question: true for `yes`, false for Cancel, Escape or a click away. */
export const askSure = (question: string, detail: ReactNode, yes: string, { at, danger = false, held, no, tag }: { at?: Element | null; /** It deletes or replaces: the button in the red tint. */ danger?: boolean; /** Held, not pressed: the button's words once it has been. */ held?: string; /** The way out's word, Cancel unless said. */ no?: string; /** Its `data-sure`, for the key that asked to find it again (a pinned tab's second ⌘W). */ tag?: string } = {}): Promise<boolean> =>
  new Promise((answer) => void window.dispatchEvent(new CustomEvent('haligtree:sure', { detail: { question, detail, yes, danger, held, no, tag, at: at ?? opener(), review: inReview(at), answer } })))

function SureAsker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ question: string; detail: ReactNode; yes: string; danger: boolean; held?: string; no?: string; tag?: string; at: Element | DOMRect | null; review: boolean; answer: (ok: boolean) => void } | null>(null)
  useEffect(() => {
    const onAsk = (event: Event): void => (chime('open'), setAsked((event as CustomEvent).detail))
    window.addEventListener('haligtree:sure', onAsk)
    return () => window.removeEventListener('haligtree:sure', onAsk)
  }, [])
  if (!asked) return null
  const answer = (ok: boolean): void => {
    // Held, it was heard going through.
    if (!ok || !asked.held) chime(ok ? 'tap' : 'fold')
    asked.answer(ok)
    setAsked(null)
  }
  return (
    <AskSheet at={asked.at} review={asked.review} label={asked.question} onLeave={() => answer(false)} data-sure={asked.tag ?? ''} role="alertdialog"
      // Its keys stay its own; Enter presses the button that has the focus (the yes, at first), as a button does.
      onKeyDown={(event) => event.stopPropagation()}>
      <AskHead title={asked.question} hint={asked.detail} />
      <AskFoot go={asked.yes} no={asked.no} danger={asked.danger} held={asked.held} onGo={() => answer(true)} onCancel={() => answer(false)} />
    </AskSheet>
  )
}


// What a toast must never cover: an open dialog, sheet or menu, and the
// footer (and its Keys panel) of a view that fills the window, like the queue's reader,
// and the composer pinned under a page, where you are typing.
// The page's hint line at its foot is stepped round too: a notice sat over its words, text over text (16 Nov 2026).
// So are a note's word counts while they show (count/word-count.tsx): the picked words' at the foot of the note, the
// whole note's past its last line. A notice sat over them (18 Nov 2026).
// And a list's floating switch (tab-chips.tsx FloatingSwitch): risen above "New", it sat over a notice's Undo (2 Dec).
// And what floats in the window's corner (the floating "New", "Top" over it, the Collecting pill): in a narrow window the lane reaches it, and a notice stood pressed
// against it over the thought bar ("The margin is put away · Undo" beside "New", 13 Dec frames).
// And a PDF's "You read on to p. 40" strip under its pages (pdf/ribbon.tsx ReadOnLine): a notice lay over its "Go there".
const PANELS = '[role="dialog"],[role="alertdialog"],[role="menu"],[data-slot="sheet-content"],[data-slot="popover-content"],[data-composer],[data-hint-line],[data-picked-count]:not([data-on-words]),.tiptap-word-count[data-clear],[data-float-switch],div[data-new-float]:not(:root),[data-back-to-top] button,[data-collecting],[data-ribbon-read-on]'

/** What a person presses, picks or types in. */
const CONTROLS = 'button,a[href],input:not([type="hidden"]),textarea,select,[role="button"],[role="tab"],[role="switch"],[role="checkbox"],[role="radio"],[role="slider"],[contenteditable="true"]'

/** What is on top at a point, never counting what is skipped: the whole pile there is asked for only under the floating thing itself. */
const topAt = (x: number, y: number, skipped: (one: Element) => boolean): Element | null => {
  const top = document.elementFromPoint(x, y)
  return top && skipped(top) ? document.elementsFromPoint(x, y).find((one) => !skipped(one)) ?? null : top
}

/**
 * The controls a person sees in a box of the window, never counting what is in `skip` (the floating thing itself). A
 * writing area or a card taller than a row is not one control aimed at but the page itself, so it is left out: a note's
 * text is not stepped round.
 * The one rule for what floats at the page's foot (the notice lane, the Collecting pill): it never covers a control a
 * person is about to use. "One of today's three" sat on a task's "Add a subtask" line, and the Collecting pill on the
 * Journal's Day / Week / Month / Year switch (13 Dec frames).
 * Found by the controls' own boxes, each then asked once whether it is on top where it meets the box (a panel or the
 * floating thing itself may cover it). It used to ask what was on top at a point every 12px down and nine across the
 * box: some 200 hit tests each time a notice came up, 75 ms of a let-go's frame on its own (keep-walk profile, 19 Dec).
 */
export function controlsIn(box: { left: number; right: number; top: number; bottom: number }, skip: (Element | null | undefined)[]): DOMRect[] {
  const inSkip = (one: Element): boolean => skip.some((part) => part?.contains(one))
  const found: DOMRect[] = []
  for (const one of document.querySelectorAll(CONTROLS)) {
    if (inSkip(one)) continue
    const at = one.getBoundingClientRect()
    if (!at.width || !at.height || at.height > 96 || at.right <= box.left || at.left >= box.right || at.bottom <= box.top || at.top >= box.bottom) continue
    // The middle of the part of it inside the box: the topmost thing seen there, and under the floating thing itself,
    // what it covers. A control inside another control is that inner one's.
    const x = (Math.max(at.left, box.left) + Math.min(at.right, box.right)) / 2
    const y = (Math.max(at.top, box.top) + Math.min(at.bottom, box.bottom)) / 2
    if (topAt(x, y, inSkip)?.closest(CONTROLS) === one) found.push(at)
  }
  return found
}

/**
 * Where the toast goes, clear of open panels: its usual place at the bottom
 * when that is free, else just under them, else just above them, else at the top.
 * Checked while something is shown, so a panel opening under it moves it.
 */
/** The toast stepping aside for a celebration: a glide on a transform, not a jump. */
const STEP_ASIDE = 'transform 220ms var(--mf-ease)'
/**
 * What stands at one side of a pane, over it or docked in it: the hidden sidebar and the Calendar's panel while the hand
 * is there, a book's own page beside the shelf, a PDF's or a note's details, a folder's margin, the panel beside the Feed.
 */
const OVER_SIDE = '[data-sidebar-peek="in"], [data-cal-side-out], aside[data-reading-panel], aside.book-panel, aside[data-props], [data-folder-margin-beside], [data-map-panel], [data-queue-panel], .page-dock-side'
/** The room a notice keeps from a box it steps round, above or below it. */
const AIR = 16

function useClearSpot(on: boolean, lane: React.RefObject<HTMLDivElement | null>): { spot: React.CSSProperties | undefined; style: React.CSSProperties | undefined } {
  const [spot, setSpot] = useState<React.CSSProperties>()
  // Whether it has been placed since it came up: 0 not yet, 1 just now, 2 since. Its place is first read two frames
  // after it comes (below), and in those frames it stood at its usual place, over the hint line, then glided up over
  // it (18 Nov 2026). So it waits unseen until it is placed, and its first placing is a jump, not a glide.
  const [placed, setPlaced] = useState<0 | 1 | 2>(0)
  // When the notice came back out from under a menu (-1 while it is under one, 0 once it is fully back).
  const held = useRef(0)
  // Whether it stands over the foot bar (the thought bar, or a floating switch). Once there it stays while it is up and
  // nothing but the foot bar is in its way: decided again each check, it stood over the bar, then moved up off it a beat later once the lines above changed
  // (13 Dec, the long run). While it stands there the bar fades away under it (main.css, data-under-notice), so the bar's
  // words are never cut to "A though" at the notice's edge, and fades back as the notice goes.
  // Kept for the switch too: asked again at every change of the page, it was half of what a row let go in the Bin held the
  // window for (22 Dec).
  const onFoot = useRef(false)
  useEffect(() => {
    // Marked on the bar itself, never on the window: of two notes side by side, both lost their thought bar (24 Dec).
    let under: Element[] = []
    const fade = (now: Element[]): void => {
      for (const one of under) if (!now.includes(one)) one.removeAttribute('data-under-notice')
      for (const one of now) one.setAttribute('data-under-notice', '')
      under = now
    }
    // Gone: it leaves from where it stood (put back at once, a leaving one glided down over the hint line as it faded),
    // and the next is placed afresh.
    // A floating switch it stands over (Review's Decks / All cards / Stats) fades away under it as the thought bar does:
    // half covered, the switch peeked out over the notice's top as if pressed onto it (15 Dec, study walk, the Done page
    // with its 1 to 5 score just above the switch, so the notice had nowhere else to go).
    if (!on) return void (setPlaced(0), (onFoot.current = false))
    // Held still while the page scrolls under it, and placed once the page comes to rest (`scrollend`): read every 150ms
    // as the rows slid past, each read found a different box in its way and the notice hopped up and down on the spot (the owner,
    // 13 Dec: "the pill remained but started gittering in its position").
    let scrolled = 0
    const onScroll = (): void => void (scrolled = performance.now())
    // Only the person's own scrolling (the wheel or the trackpad): a page that scrolls itself (a row brought into view,
    // a list laid out again) kept every check skipped, and the notice stayed over the rows it should step round.
    document.addEventListener('wheel', onScroll, { capture: true, passive: true })
    const check = (): void => {
      if (performance.now() - scrolled < 300) return
      const { innerWidth: width, innerHeight: height } = window
      const boxes: DOMRect[] = []
      // A menu or a popover is stepped round by holding still and fading, never by moving: a toast that flew up over a
      // context menu opened on it, then went, read as a glitch (the user, 15 Nov 2026).
      const menus: DOMRect[] = []
      // The foot bar (the thought bar while it is not being typed in, a list's tab chips): controls a person can reach again
      // a second later, so a notice may stand over them, never over the person's words or rows instead (the lead, 13 Dec:
      // stepped over the thought bar, "Archived: only in Archive now" lay on a note's "Write the essay" line).
      const foot: DOMRect[] = []
      // Whose they are: each fades away while a notice stands over it.
      const footOf = new Map<DOMRect, Element>()
      // A digest's page covers the whole window: what lies under it (a composer, a hint line) is out of sight, not stepped round.
      const book = document.querySelector('[data-wrap-story]')
      for (const one of document.querySelectorAll<HTMLElement>(PANELS)) {
        if (book && !book.contains(one)) continue
        // A menu on its way out (a line in it was just picked, which is often what made the toast)
        // is not stepped round: the toast went over it for a moment, then dropped to the bottom.
        if (one.closest('[data-state="closed"]')) continue
        // A box that is only placed (a bare popover, components/ui/popover.tsx) is as tall as its card's tallest state:
        // what is drawn is its card. Read by the box, a notice under the empty room below the Calendar's popover was
        // hidden, its Undo out of reach while the popover held words.
        const at = (one.classList.contains('mf-pop-hold') ? one.querySelector(':scope > .mf-pop-card') ?? one : one).getBoundingClientRect()
        if (!at.width || !at.height) continue
        // A popover you are writing in (the Calendar's new event, `data-takes-keys`) is stepped round like a panel, never
        // faded under: hidden under it, the notice of what was just made took its Undo out of reach while you wrote the next.
        // A dialog over the page (⌘K's search, a sheet) is held still and faded under too: a notice that flew to the top
        // of the window to clear it read as the notice moving on its own (the owner, 27 Nov: "toasts are moved up when
        // something else opens"). It comes back where it was once the dialog closes.
        if (one.matches('[role="menu"],[data-slot="popover-content"]:not([data-takes-keys]),[role="dialog"]:not([data-wrap-story]):not([aria-label="Reading"]):not([data-pass]):not([data-takes-keys])')) {
          menus.push(at)
          continue
        }
        // The queue's reader, Tidy and Decide are the page itself while they are up: only their footer and Keys count,
        // so a toast sits just above the keys, never over the header's words.
        // A digest is a page that scrolls under the notice, as any page does.
        if (one.hasAttribute('data-wrap-story')) continue
        if (one.getAttribute('aria-label') === 'Reading' || one.hasAttribute('data-pass')) {
          for (const part of one.querySelectorAll<HTMLElement>('footer, [aria-label="Keys"]')) boxes.push(part.getBoundingClientRect())
        } else {
          boxes.push(at)
          if (one.matches('[data-float-switch]') || (one.matches('[data-composer]') && !one.contains(document.activeElement))) foot.push(at), footOf.set(at, one)
        }
      }
      // A side or a height of the lane as the window sets it.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const given = (name: string): number | null => {
        const said = lane.current ? getComputedStyle(lane.current).getPropertyValue(name).trim() : ''
        return said ? parseFloat(said) * (said.endsWith('rem') ? rem : 1) : null
      }
      // Two panes side by side: the lane is the front pane's own, the one just acted in, so a notice never straddles the
      // gap between them ("Card made" across the PDF and the note beside it, 13 Dec frames).
      // Only the part of the pane inside the window: a pane standing partly past the window's edge set the lane past it,
      // and the notice centred in that lane stood cut off at the window's right ("Moved to…", the owner, 19 Dec). With
      // less than a toast's room of it inside the window, the window's own lane.
      const front = document.querySelector<HTMLElement>('[data-pane-front]')?.getBoundingClientRect()
      const inside = front ? { left: Math.max(0, front.left), right: Math.min(width, front.right) }
        : { left: given('--toast-left') ?? 0, right: width - Math.max(given('--toast-right') ?? 0, given('--wrap-offer-room') ?? 0) }
      // And only the part no panel stands over, one pane or two: centred in the whole pane, a notice began under the
      // Calendar's panel, its mark and first letters out of sight (22 Dec).
      let covered = false
      for (const one of document.querySelectorAll<HTMLElement>(OVER_SIDE)) {
        const over = one.getBoundingClientRect()
        // Not drawn, in the other pane, or as wide as its pane (a narrow pane stacks it under the page): nothing to clear.
        if (!over.width || over.left >= inside.right || over.right <= inside.left || Math.max(over.left - inside.left, inside.right - over.right) < 320) continue
        covered = true
        if (over.left - inside.left < inside.right - over.right) inside.left = Math.max(inside.left, over.right)
        else inside.right = Math.min(inside.right, over.left)
      }
      const pane = (front || covered) && inside.right - inside.left >= 320 ? new DOMRect(inside.left, 0, inside.right - inside.left, height) : undefined
      const sides: React.CSSProperties | undefined = pane?.width ? { left: Math.round(pane.left), right: Math.round(width - pane.right) } : undefined
      // The toast's lane: the middle of the window, as wide as a toast gets.
      const strip = pane?.width ? pane : lane.current?.getBoundingClientRect()
      const middle = strip ? (strip.left + strip.right) / 2 : width / 2
      // As wide as one may get (its max-w, 36rem): in plain px, a larger interface size made notices wider than was looked
      // for, and a long one lay over “New note” (22 Dec).
      const most = 36 * rem
      const half = Math.min(most, (strip?.width ?? width) - 32) / 2
      const hit = boxes.filter((at) => at.height && at.right > middle - half && at.left < middle + half)
      // Its usual height off the bottom, as the window sets it (the box lifts it over its own footer).
      const usual = given('--toast-bottom') ?? rem * 1.25
      // As tall as the notice really is: a long one wraps to two lines, and stepped round as one line it stood over the
      // box it was meant to clear.
      const toast = lane.current?.querySelector<HTMLElement>('[data-toast]')
      const tall = Math.max(48, toast?.offsetHeight ?? 0)
      // Whether a notice standing `bottom` off the window's foot keeps `air` from a box, above it or below it. Exactly
      // `air` away counts: the places it steps to are worked out at exactly that distance, and read as "less than", every
      // one of them failed, so with a page tip at the foot no place was free and the notice flew to the window's top, over
      // the tab bar's names and ✕ (17 walks, 13 Dec gate). Half a pixel either way for boxes at fractions of a pixel.
      const apart = (bottom: number, at: DOMRect, air: number): boolean => height - bottom <= at.top - air + 0.5 || height - bottom - tall >= at.bottom + air - 0.5
      const free = (bottom: number): boolean => bottom >= 8 && height - bottom - tall >= 12 && hit.every((at) => apart(bottom, at, AIR))
      // Stepped only as far as it must: the free place nearest its usual one, just under or just over one of the boxes
      // in its way. Read as "over the highest box in the lane", a word count or the Vim chip far up the page, under a
      // line being written, pulled a notice standing over the floating switch at the foot up onto the words (the owner,
      // 6 Dec).
      // With air between, 16px either side, its usual place too: at 8 to 10 a notice over Review's Decks / All cards / Stats
      // switch read as pressed onto it once the switch's own shadow took its share (13 Dec frames).
      const spots = hit.flatMap((at) => [height - at.bottom - tall - AIR, height - at.top + AIR]).filter(free).sort((a, b) => Math.abs(a - usual) - Math.abs(b - usual) || a - b)
      const near = (from: number) => (a: number, b: number): number => Math.abs(a - from) - Math.abs(b - from) || a - b
      const first = free(usual) ? usual : spots.length ? spots[0] : null
      // Clear of the panels, and of the controls where it would stand too: stepped just over or under the one it would
      // cover, if there is room nearby. A list's rows packed with controls leave none, and it stays where it was.
      const wide = Math.min(half, (toast?.offsetWidth || 2 * half) / 2) + 8
      const soft = first === null ? [] : controlsIn({ left: middle - wide, right: middle + wide, top: Math.max(0, height - first - tall - 200), bottom: Math.min(height, height - first + 60) }, [lane.current])
      const clearOf = (bottom: number): boolean => free(bottom) && soft.every((at) => apart(bottom, at, 8))
      const stepped = first === null || clearOf(first) ? first
        : [...spots, ...soft.flatMap((at) => [height - at.bottom - tall - 8, height - at.top + 8])].filter((bottom) => bottom >= first - 60 && bottom <= first + 200 && clearOf(bottom)).sort(near(first))[0] ?? first
      // Words where it would stand: what is on top at points across its box, past the notice and the foot bar, that holds
      // words of its own (a row, a line of a note, a heading).
      const wordsAt = (bottom: number): boolean => {
        for (let y = height - bottom - tall + 6; y <= height - bottom - 6; y += 10) for (let n = 0; n <= 8; n++) {
          const x = middle - wide + ((2 * wide) * n) / 8
          const top = topAt(x, y, (one) => !!lane.current?.contains(one))
          if (!top || foot.some((at) => x >= at.left && x <= at.right && y >= at.top && y <= at.bottom)) continue
          if ([...top.childNodes].some((one) => one.nodeType === 3 && one.textContent?.trim()) || top.closest('[data-task-row],[data-row],[data-index]')) return true
        }
        return false
      }
      // Stepped off its usual place only round the foot bar, onto words: it stands over the foot bar instead.
      const footOnly = foot.length > 0 && usual >= 8 && hit.every((at) => foot.includes(at) || apart(usual, at, AIR))
      const overFoot = onFoot.current = footOnly && stepped !== null && stepped !== usual && (onFoot.current || (wordsAt(stepped) && !wordsAt(usual)))
      const best = overFoot ? usual : stepped
      fade(overFoot ? foot.filter((at) => at.right > middle - wide && at.left < middle + wide && !apart(usual, at, 0)).map((at) => footOf.get(at)!) : [])
      // With no free place at all it stays in its one place at the foot: never at the window's top, where it lay over the
      // tab bar's names and ✕ while the Feed and a focus session's overrun said theirs at the foot (13 Dec gate).
      const clear: React.CSSProperties | undefined = best === null || best === usual ? undefined : { bottom: best }
      // A celebration showing where the toast would land: the toast steps aside,
      // centred in the room left of the card, or, with too little room there
      // (the box's card is centred), sits just above it. Never over it.
      const party = [...document.querySelectorAll<HTMLElement>('[data-celebration] > *')].map((one) => one.getBoundingClientRect()).filter((at) => at.width && at.height)
      const low = clear?.top === undefined ? height - (typeof clear?.bottom === 'number' ? clear.bottom : usual) : 12 + tall
      // Against the lane where it would be, not where it has stepped to, so it does not swing back and forth.
      const left = strip?.left ?? 0
      const right = pane?.width ? pane.right : width - (given('--toast-right') ?? 0)
      const reach = Math.min(most, right - left - 32) / 2
      const meets = party.filter((at) => at.top < low && at.bottom > low - tall && at.right > (left + right) / 2 - reach && at.left < (left + right) / 2 + reach)
      const lifted: React.CSSProperties | undefined = !meets.length ? clear
        // Moved from where it would be by a transform: the lane's right edge in to the card
        // (its centred toast goes half as far), or the toast lifted to just above the card.
        : Math.min(...meets.map((at) => at.left)) - left >= 360 ? { ...clear, transform: `translateX(${(Math.min(...meets.map((at) => at.left)) - 12 - right) / 2}px)`, transition: STEP_ASIDE }
        : { ...clear, transform: `translateY(${Math.min(...meets.map((at) => at.top)) - 8 - low}px)`, transition: STEP_ASIDE }
      const placed: React.CSSProperties | undefined = sides ? { ...lifted, ...sides } : lifted
      // Under an open menu where it stands: it fades there and comes back there, never moved. Hidden once faded: the
      // notices sit over menus (z 60 to their 50), and a faded one still took the clicks meant for the menu's lines.
      // Back out as quickly as it went, for a beat after the menu goes: the day's page fades the lane slowly, a beat
      // late (main.css, data-day-aside), which is for writing, not for a menu closing.
      const under = menus.some((at) => at.top < low && at.bottom > low - tall && at.right > middle - half && at.left < middle + half)
      const now = performance.now()
      held.current = under ? -1 : held.current === -1 ? now : held.current && now - held.current < 300 ? held.current : 0
      const quick = [placed?.transition, 'opacity 120ms var(--mf-ease)'].filter(Boolean).join(', ')
      const next: React.CSSProperties | undefined = under ? { ...placed, opacity: 0, visibility: 'hidden', transition: `${quick}, visibility 0s linear 120ms` }
        : held.current ? { ...placed, transition: quick }
        : placed
      setSpot((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next))
      setPlaced((was) => (was ? 2 : 1))
    }
    // Read only once a frame is painted, so it reads the page as already laid out: read in the
    // frame its toast came with (a move to the Bin opening the next note), it laid that note out
    // there and then, 30 to 112ms. First looked a frame on: picking a menu's line shows the toast
    // before that menu has begun to close.
    let off = afterPaint(() => (off = afterPaint(check)))
    // Placed again whenever something may have come into its way or gone: a node put in or taken out anywhere (a menu,
    // a panel, a celebration, the page under it drawn anew, the notice's own words), a menu opening or closing, a glide
    // or a fade coming to its end, typing, the window's size, a scroll coming to rest. Looked at on a 150 ms clock
    // instead, it read the place of every control in the window and what stood on top of each about seven times a
    // second for as long as a notice was up, 12 to 15 ms a time, inside a drop's landing frames (19 Dec plain profile).
    // Its own placing changes only its style, which is not watched, so placing it never sets it off again.
    const again = (): void => void (off(), (off = afterPaint(check)))
    const rested = (): void => ((scrolled = 0), again())
    const changed = new MutationObserver(again)
    changed.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state', 'hidden', 'open'] })
    const events = ['animationend', 'transitionend', 'input'] as const
    for (const one of events) document.addEventListener(one, again, { capture: true, passive: true })
    document.addEventListener('scrollend', rested, { capture: true, passive: true })
    window.addEventListener('resize', again)
    return () => {
      off()
      changed.disconnect()
      for (const one of events) document.removeEventListener(one, again, { capture: true })
      document.removeEventListener('scrollend', rested, { capture: true })
      window.removeEventListener('resize', again)
      fade([])
      document.removeEventListener('wheel', onScroll, { capture: true })
    }
  }, [on])
  const style: React.CSSProperties | undefined = !on ? spot : !placed ? { ...spot, visibility: 'hidden', transition: 'none' } : placed === 1 ? { ...spot, transition: 'none' } : spot
  return { spot, style }
}

/** How many notice areas this window has up: with none, a failed save is said on the nudge card instead (main.tsx). */
export let toasters = 0

/**
 * The Undo of the notice up now, for a page that offers the same Undo of its own once the notice goes: while it is up,
 * the page waits, so the two are never said at once. The emptied Inbox's "Undo / Open the Bin" stood right above
 * "Moved 163 to the Bin · Open the Bin · Undo" (13 Dec gate).
 */
let noticeUndo: (() => void) | null = null
const noticeWatchers = new Set<() => void>()
const tellNotice = (undo: (() => void) | null): void => {
  if (noticeUndo === undo) return
  noticeUndo = undo
  for (const one of noticeWatchers) one()
}
export const useNoticeUndo = (): (() => void) | null => useSyncExternalStore((told) => (noticeWatchers.add(told), () => void noticeWatchers.delete(told)), () => noticeUndo)

export function Toaster({ page }: {
  /**
   * The page in front (the main window's view). A notice already up when the person moves to another page goes there
   * and then, its Undo kept for ⌘Z as when its time runs out: left up, "Paragraph deleted Undo" sat over Settings' rows
   * and a lookup's error over the next page's (R1, 13 Dec). One said by the very act that moves (made, then opened)
   * stays. A problem stays to be read.
   */
  page?: string
} = {}): React.JSX.Element | null {
  const [shown, setShown] = useState<{ text: string; undo?: () => void; tone?: ToastTone; action?: ToastAction; made?: Made; key: number } | null>(null)
  const shownNow = useRef(shown)
  shownNow.current = shown
  useEffect(() => tellNotice(shown?.undo ?? null), [shown])
  useEffect(() => () => tellNotice(null), [])
  // The steps ⌘Z holds besides the notice's own, oldest first: changes made quietly, and the Undo of each notice a
  // newer one took the place of, so ⌫ twice then ⌘Z twice brings both back, newest first. No clock: like any Mac app,
  // ⌘Z still takes a step back long after its notice went (the user, 25 Nov: "why is there a time limit on undo?").
  // The newest 50 are kept.
  // A step that puts back an old copy (`guarded`) notes how its things stand as it is held, to be compared on ⌘Z.
  const [held, setHeld] = useState<{ undo: () => void; key: number; nudge?: boolean; stamps?: Promise<string> }[]>([])
  const keep = (was: typeof held, one: (typeof held)[number]): typeof held => [...was, one].sort((a, b) => a.key - b.key).slice(-50)
  const stamped = (one: (typeof held)[number]): (typeof held)[number] => {
    const { things, saving } = guardOf(one.undo)
    return things?.length ? { ...one, stamps: saving ? saving.then(() => stampsOf(things), () => '') : stampsOf(things) } : one
  }
  /** The notice's time is up: it goes, and its Undo joins the steps ⌘Z holds, in turn. */
  const expire = (): void => {
    const gone = shownNow.current
    if (gone?.undo) {
      const one = stamped({ undo: gone.undo, key: gone.key })
      setHeld((was) => keep(was, one))
    }
    clear()
  }
  /** It goes with nothing kept of it. News that waited for it (`news`) has its turn. */
  const clear = (): void => {
    void setShown(null)
    const next = waiting.current.shift()
    if (next) window.dispatchEvent(new CustomEvent('haligtree:toast', { detail: { ...next, news: false } }))
  }
  const waiting = useRef<Record<string, unknown>[]>([])
  const [wait, setWait] = useState<{ label: string; state: OrbState; job?: string } | null>(null)
  useEffect(() => {
    const onWait = (event: Event): void => setWait((event as CustomEvent).detail)
    window.addEventListener('haligtree:wait', onWait)
    return () => window.removeEventListener('haligtree:wait', onWait)
  }, [])
  // The stickies tidied down the right of the screen (⌘K, the menu bar, a
  // sticky's right click), said in the one window main picks, with the way back.
  useEffect(() => window.api.onStickiesTidied((count) => {
    chime('gather')
    toast(count === 1 ? 'Sticky tidied to the right of your screen' : `${num(count)} stickies tidied down the right of your screen`, undefined, 'success', { label: 'Put them back', key: 'B', run: () => (chime('back'), window.api.untidyStickies()) })
  }), [])
  // A name the app gave in the background (a recording named by what was said, a long name made short): it rolls in
  // where it is shown, and a recording's is said in a quiet notice whose Undo puts the old name back (long-names.ts).
  useEffect(() => window.api.onRenamed(({ id, from, to, was, quiet, fromEvent }) => {
    namedByApp(id, to)
    if (quiet) return
    news(`Named ${quoted(to, 60)} ${fromEvent ? 'after its event' : 'by what was said'}`, () => (namedByApp(id, from), void call('names:undo', was).then(() => chime('undo'))))
  }), [])
  // A sticky taken down from its own X or ⌘W, said in the window in sight, with the way back.
  useEffect(() => window.api.onStickyTaken((title) => {
    toast(title ? `${quoted(title, 40)} taken off the desktop` : 'Taken off the desktop', undefined, 'success', { label: 'Put it back', key: 'B', run: () => (chime('stick'), window.api.putStickyBack()) })
  }), [])
  // Back from a restore: which copy this is now, said once (main/index.ts, tellRestored).
  useEffect(() => {
    const onRestored = (event: Event): void => {
      chime('rewind')
      toast(`Restored from ${(event as CustomEvent<string>).detail}. What you had just before is kept with the backups, so this can be undone the same way`, undefined, 'success')
    }
    window.addEventListener('haligtree:restored', onRestored)
    return () => window.removeEventListener('haligtree:restored', onRestored)
  }, [])
  // A job main ran stopped with nothing kept (an import): said as every “Stop” says it.
  useEffect(() => {
    const onStopped = (event: Event): void => toast((event as CustomEvent<string>).detail, undefined, 'info')
    window.addEventListener('haligtree:job-stopped', onStopped)
    return () => window.removeEventListener('haligtree:job-stopped', onStopped)
  }, [])
  // The first launch after the rename: the notes were copied in from the old folder, kept as it was (main/old-data.ts).
  useEffect(() => {
    const onMoved = (event: Event): void => {
      chime('settled')
      toast(`Your notes from Vigil are here. The old copy is kept in ${(event as CustomEvent<string>).detail} as a backup`, undefined, 'success')
    }
    window.addEventListener('haligtree:moved-in', onMoved)
    return () => window.removeEventListener('haligtree:moved-in', onMoved)
  }, [])
  // The daily backup, failed twice in a row (main says why), or working again.
  useEffect(() => window.api.onBackupTrouble?.((reason) => {
    window.dispatchEvent(new CustomEvent('haligtree:backups'))
    if (!reason) return (chime('settled'), toast('Backups are running again'))
    chime('nope')
    toast(`Backups have stopped: ${reason}.`, undefined, 'error', { label: 'Choose another folder', key: 'C', run: () => void chooseBackupFolder() })
  }), [])
  // The toast's clock: it stops while the pointer rests on the toast or the
  // window is away (another app, hidden), and starts again with the time it
  // had left, so the Undo is still there when the hand or the eye comes back.
  const clock = useRef<{ timer?: ReturnType<typeof setTimeout>; left: number; since: number; held: Set<string> }>({ left: 0, since: 0, held: new Set() })
  /**
   * The notice put away before its time (its next step taken, what it made opened, the page left): gone now, its Undo
   * kept for ⌘Z as when its time runs out. Pressing "Open" on "Now a question" dropped its Undo, so ⌘Z after it did
   * nothing and the note stayed out of the Inbox (19 Dec).
   */
  const putAway = (): void => {
    clearTimeout(clock.current.timer)
    clock.current.timer = undefined
    clock.current.left = 0
    expire()
  }
  const hold = useCallback((why: string): void => {
    const at = clock.current
    if (at.held.has(why)) return
    at.held.add(why)
    if (at.timer === undefined) return
    clearTimeout(at.timer)
    at.timer = undefined
    at.left = Math.max(0, at.left - (Date.now() - at.since))
  }, [])
  const release = useCallback((why: string): void => {
    const at = clock.current
    if (!at.held.delete(why) || at.held.size || at.timer !== undefined || !at.left) return
    at.left = Math.max(1500, at.left)
    at.since = Date.now()
    at.timer = setTimeout(() => (at.timer = undefined, at.left = 0, expire()), at.left)
  }, [])
  useEffect(() => {
    const blur = (): void => hold('blur')
    const focus = (): void => release('blur')
    const seen = (): void => (document.hidden ? hold('hidden') : release('hidden'))
    // A note being opened again from the book (lib/same-words.ts `reread`): the notice of what changed it waits until
    // the note is drawn, so a long one's seconds of reading never use up the time to reach its Undo.
    const drawing = (event: Event): void => ((event as CustomEvent<boolean>).detail ? hold('drawing') : release('drawing'))
    window.addEventListener('blur', blur)
    window.addEventListener('focus', focus)
    document.addEventListener('visibilitychange', seen)
    window.addEventListener('haligtree:note-drawing', drawing)
    return () => {
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
      document.removeEventListener('visibilitychange', seen)
      window.removeEventListener('haligtree:note-drawing', drawing)
    }
  }, [hold, release])
  useEffect(() => {
    const at = clock.current
    const stop = (): void => { clearTimeout(at.timer); at.timer = undefined; at.left = 0 }
    const onToast = (event: Event): void => {
      const detail = (event as CustomEvent).detail
      // Quick capture put away (or on its way out): news of what it did is not
      // left waiting for the next time it opens. Its Undo is still held for ⌘Z.
      if (document.documentElement.hasAttribute('data-box-away') && detail.tone !== 'error' && detail.tone !== 'warning') {
        if (detail.undo) quietly(detail.undo)
        return
      }
      // News of an earlier act waits behind a notice whose Undo is up: the newest act's Undo stays in sight.
      if (detail.news && shownNow.current?.undo) return void waiting.current.push(detail)
      stop()
      // A notice over one that had an Undo: that Undo stays ⌘Z's, a step behind this one's (if it has one).
      const before = shownNow.current
      if (before?.undo && before.undo !== detail.undo) window.dispatchEvent(new CustomEvent('haligtree:undoable', { detail: { undo: before.undo, at: before.key } }))
      setShown({ ...detail, key: Date.now() })
      // By what it asks of you: main/waits.ts.
      at.left = detail.undo ? TAKE_BACK : detail.action || detail.tone === 'error' || detail.tone === 'warning' ? READ : SAID
      at.since = Date.now()
      // A new toast is not under the pointer yet, whatever the old one was, nor its menu open.
      at.held.delete('pointer')
      at.held.delete('menu')
      if (document.hidden) at.held.add('hidden')
      if (!at.held.size) at.timer = setTimeout(() => (at.timer = undefined, at.left = 0, expire()), at.left)
    }
    // A call to the database that failed with nobody to catch it says so, rather than a success toast just never
    // coming. Whether it was a read or a write is not known here (861 channels, named every way), so it never says
    // "Not saved": that is said only where the caller knows it was a save. It says the real cause.
    const onFail = (event: PromiseRejectionEvent): void => {
      const message = String(event.reason?.message ?? event.reason ?? '')
      if (!message.includes('Error invoking remote method')) return
      // The window was updated but the app behind it was not (a new build half-loaded, or a dev reload): nothing was
      // lost, and "Not saved" would be untrue. Say the real cause once.
      if (message.includes('No handler registered')) return void refuse('Restart Haligtree to finish updating: part of it is still the older version.', 'warning')
      refuse(`That did not go through: ${whyFailed(event.reason)}.`, 'error')
    }
    // Closed by whoever showed it; with words given, only while those words are the ones shown.
    const onGone = (event: Event): void => {
      const text = (event as CustomEvent<{ text?: string } | null>).detail?.text
      if (text && shownNow.current?.text !== text) return
      stop()
      clear()
    }
    // The editor an Undo belongs to is gone (lib/undo-in.ts): its notice goes with it, and ⌘Z lets the step go.
    const onUndoGone = (event: Event): void => {
      const undo = (event as CustomEvent<() => void>).detail
      if (shownNow.current?.undo === undo) (stop(), clear())
      setHeld((was) => (was.some((one) => one.undo === undo) ? was.filter((one) => one.undo !== undo) : was))
    }
    window.addEventListener('haligtree:undo-gone', onUndoGone)
    window.addEventListener('haligtree:toast', onToast)
    window.addEventListener('haligtree:untoast', onGone)
    window.addEventListener('unhandledrejection', onFail)
    toasters++
    return () => {
      toasters--
      stop()
      window.removeEventListener('haligtree:undo-gone', onUndoGone)
      window.removeEventListener('haligtree:untoast', onGone)
      window.removeEventListener('haligtree:toast', onToast)
      window.removeEventListener('unhandledrejection', onFail)
    }
  }, [])
  // A change made without a toast (quietly), or a notice's Undo a newer notice took the place of: held out of sight, for ⌘Z.
  useEffect(() => {
    const hold = (one: { undo: () => void; key: number; nudge?: boolean }): void => {
      const step = stamped(one)
      setHeld((was) => keep(was, step))
    }
    const onHeld = (event: Event): void => {
      const { undo, at } = (event as CustomEvent<{ undo: () => void; at?: number }>).detail
      hold({ undo, key: at ?? Date.now() })
    }
    window.addEventListener('haligtree:undoable', onHeld)
    // An answer on a nudge card or the focus pill (their windows rarely have the keys): ⌘Z here
    // takes it back, until their own Undo did (said with no words).
    const offNudge = window.api?.onFloatUndoable?.((words) => {
      if (!words) return setHeld((was) => was.filter((one) => !one.nudge))
      hold({ undo: () => window.api.floatUndo(), key: Date.now(), nudge: true })
    })
    return () => (offNudge?.(), window.removeEventListener('haligtree:undoable', onHeld))
  }, [])
  // Moved on: the notice that was up before this page came goes (`page`). One set in the same draw as the move is the
  // move's own notice and stays; so does a problem's.
  const shownBefore = useRef(shown)
  const pageWas = useRef(page)
  useEffect(() => {
    if (page === pageWas.current) return
    pageWas.current = page
    const up = shownNow.current
    if (up && up === shownBefore.current && up.tone !== 'error' && up.tone !== 'warning') putAway()
  }, [page]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void (shownBefore.current = shown))
  // The toast's next step on its own key, while it is up and you are not writing: a tool's key
  // (lib/tool-keys.ts), asked before the app's own, so a toast's C is never also a new capture.
  useToolKeys(shown?.action ? (event) => {
    if (!shown.action || event.metaKey || event.ctrlKey || event.altKey || typing() || keySaid(event).toLowerCase() !== shown.action.key.toLowerCase()) return false
    putAway()
    shown.action.run()
    return true
  } : null)
  // ⌘Z takes back what the toast offers (or the newer quiet change), outside a
  // field or the editor, which keep their own undo, always.
  useEffect(() => {
    // Whichever came last is what ⌘Z takes back; the next ⌘Z, the one before it.
    const top = held.at(-1)
    const back = top && (!shown?.undo || top.key > shown.key) ? top : shown?.undo ? { undo: shown.undo, key: shown.key } : null
    if (!back && !shown?.action) return
    const undo = (): void => {
      if (!back) return
      // A held step that would put back an old copy: dropped, and said quietly, if its things changed since.
      const things = back === top && top.stamps ? guardOf(top.undo).things : undefined
      if (things && top?.stamps) {
        const step = top
        setHeld((was) => was.filter((one) => one !== step))
        // Read again only once the first reading is in: pressed while the change is still being saved, that one waits for it.
        void top.stamps.then(async (was) => {
          if (was !== await stampsOf(things)) return void toast('Changed since; nothing undone', undefined, 'info')
          chime('undo')
          quietFor(UNDO_HUSH)
          step.undo()
          undone()
        })
        return
      }
      chime('undo')
      quietFor(UNDO_HUSH)
      back.undo()
      undone()
      if (back === top) setHeld((was) => was.filter((one) => one !== top))
      else void setShown(null)
    }
    const onKey = (event: KeyboardEvent): void => {
      // Reading full screen counts as a list, not as typing, unless writing in it.
      const reading = !!document.activeElement?.closest?.('[aria-label="Reading"]') && !document.activeElement?.closest?.('[contenteditable="true"]')
      if (!back || !isKey(event, '⌘Z') || (typing() && !reading)) return
      event.preventDefault()
      undo()
    }
    // In a note or a field, ⌘Z is the notice's while nothing was changed there since it came up (quick capture's field
    // always has the keys: ⌘Z after ⌫ on its list brings the rows back); once anything was, it is the field's own.
    const onWritingUndo = (event: KeyboardEvent): void => {
      if (!back || !isKey(event, '⌘Z')) return
      if (focus() === null || lastEdit > back.key) return
      event.preventDefault()
      event.stopPropagation()
      undo()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keydown', onWritingUndo, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keydown', onWritingUndo, true)
    }
  }, [shown, held])
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (['Meta', 'Shift', 'Alt', 'Control'].includes(event.key) || isKey(event, '⌘Z', '⇧⌘Z')) return
      if (focus() !== null) edited()
    }
    window.addEventListener('keydown', onKey, true)
    for (const kind of ['input', 'paste', 'drop']) window.addEventListener(kind, edited, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      for (const kind of ['input', 'paste', 'drop']) window.removeEventListener(kind, edited, true)
    }
  }, [])
  const lane = useRef<HTMLDivElement>(null)
  const trouble = useSaveTrouble()
  const left = useRecordingsLeft()
  const { spot, style } = useClearSpot(!!shown || !!wait || !!trouble || !!left.one, lane)
  // Hidden under an open menu, the notice's clock stops, as it does with the window away: its words and its Undo are
  // still there to read when the menu goes (its 3.2 s ran out unseen under a menu otherwise).
  const covered = !!shown && spot?.visibility === 'hidden'
  useEffect(() => (covered ? hold('covered') : release('covered')), [covered, hold, release])
  // Asker always in the same place, so a toast coming or going never
  // remounts it and loses a question being answered.
  return (
    <>
    <Asker />
    <RenameHere />
    <SureAsker />
    <KindAsker />
    <QuestionAsker />
    <BookAsker />
    <VaultPicker />
    <ImportFolders />
    <ImportDoneCard />
    <ApkgAskSheet />
    <GoalAsker />
    <MilestoneAsker />
    <RestoreAsker />
    <Beam />
    {wait && !wait.job && !shown && <div style={style} className="pointer-events-none fixed right-[max(var(--toast-right,0px),var(--wrap-offer-room,0px))] bottom-[var(--toast-bottom,20px)] left-[var(--toast-left,0px)] z-(--layer-notice) flex justify-center">
      <Orb state={wait.state} label={wait.label} className="bg-popover shadow-(--mf-panel-shadow) animate-in fade-in-0 slide-in-from-bottom-2 duration-200" />
    </div>}
    {/* Centred along the bottom, where the eye drops after acting. It
        leaves the way it came. A new one takes its place at once, the old
        gone first in a blink: faded one into the other, their words lay
        over each other (22 Dec). */}
    <div ref={lane} style={style} className="pointer-events-none fixed top-[var(--toast-top,auto)] right-[max(var(--toast-right,0px),var(--wrap-offer-room,0px))] bottom-[var(--toast-bottom,20px)] left-[var(--toast-left,0px)] z-(--layer-notice) flex flex-col items-center gap-2 transition-[bottom] duration-200 ease-[var(--mf-ease)] motion-reduce:transition-none">
    {/* Words not saved yet: one line above the toasts, up until they are in. */}
    <SaveTroubleLine />
    <ImportProgress />
    {/* A job that can be stopped keeps its “Stop” in reach above any toast, never hidden behind one. */}
    {wait?.job && <Orb state={wait.state} label={wait.label} stop={() => stopJob(wait.job!)} className="bg-popover shadow-(--mf-panel-shadow) animate-in fade-in-0 slide-in-from-bottom-2 duration-200" />}
    <AnimatePresence mode="wait" initial={false} custom={!!shown}>
    {shown && <motion.div
      key={shown.key}
      data-toast=""
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, transform: shift('translateY(8px)') }}
      animate={{ opacity: 1, transform: shift('translateY(0px)') }}
      exit="gone"
      variants={{ gone: (next: boolean) => ({ opacity: 0, transform: shift(next ? 'translateY(0px)' : 'translateY(8px)'), transition: { duration: next ? 0.06 : 0.15, ease: [0.42, 0, 0.58, 1] as const } }) }}
      onPointerEnter={() => hold('pointer')}
      onPointerLeave={() => release('pointer')}
      // The bars' own material (main.css .mf-notice): it has to be seen from the corner of the eye, on any theme.
      className="mf-notice pointer-events-auto mx-4 flex max-w-[min(36rem,calc(100%-2rem))] min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 font-medium"
    >
      {/* Plain news is its words alone. Only what needs a second look has a mark, on the words' first line, which may be
          one of three; a warning's moves once as it lands, an error's cross keeps still. */}
      {(shown.tone === 'error' || shown.tone === 'warning') && (
        <span className="-mr-1 flex h-[1lh] shrink-0 items-center self-start mt-[calc((1.875rem-1lh)/2)]">
          {shown.tone === 'error'
            ? <CircleX className="size-4 shrink-0 text-[var(--tt-color-text-red)]" />
            : <AliveIcon play icon={TriangleAlertIcon} size={16} className="text-[var(--tt-color-text-orange)]" />}
        </span>
      )}
      {/* With a button beside it, the words keep room to be read: in a narrow place (the box's foot) the
          buttons go under them rather than squeezing them to a word a line, and a long one ends in an
          ellipsis on its third line, so what it says (where things went) is never cut to "Made ...". */}
      {shown.made ? (() => {
        const made = shown.made
        // What it made, one click away: the words open it (⌥ to the side), a right click offers the row's ways in.
        return (
          <RowMenu items={madeMenu(made, putAway)} onOpenChange={(open) => (open ? hold('menu') : release('menu'))}>
            <span
              role="link"
              tabIndex={0}
              data-toast-made={`${made.type}:${made.id}`}
              className={`${shown.text.length > 40 ? 'min-w-[min(13rem,100%)] flex-1' : 'min-w-0'} ${shown.undo || (shown.action && shown.tone !== 'error') ? 'line-clamp-3' : ''} cursor-pointer text-pretty wrap-break-word decoration-muted-foreground/50 underline-offset-2 hover:underline`}
              title={shown.undo || shown.action ? shown.text : undefined}
              onClick={(event) => (putAway(), openMade(made, event.altKey))}
              onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), putAway(), openMade(made, event.altKey))}
            >{shown.text}</span>
          </RowMenu>
        )
      })() : <span className={`${shown.text.length > 40 ? 'min-w-[min(13rem,100%)] flex-1' : 'min-w-0'} ${shown.undo || (shown.action && shown.tone !== 'error') ? 'line-clamp-3 text-pretty wrap-break-word' : 'text-pretty wrap-break-word'}`} title={shown.undo || shown.action ? shown.text : undefined}>{shown.text}</span>}
      {(shown.action || shown.undo) && <span className="mf-notice-acts">
        {shown.action && (
          <button
            type="button"
            className="mf-notice-act"
            onClick={() => {
              putAway()
              shown.action?.run()
            }}
          >
            {shown.action.label} <kbd>{shown.action.key}</kbd>
          </button>
        )}
        {shown.undo && (
          <button
            type="button"
            className="mf-notice-act"
            onClick={() => {
              chime('undo')
              quietFor(UNDO_HUSH)
              shown.undo?.()
              undone()
              void setShown(null)
            }}
          >
            Undo <kbd>⌘Z</kbd>
          </button>
        )}
      </span>}
    </motion.div>}
    </AnimatePresence>
    {/* Last, at the lane's foot: a toast comes above it, so “Keep” and “Discard” never move under the hand. */}
    <RecordingLeftLine left={left} />
    </div>
    </>
  )
}

/**
 * A scrolling area that eases, as Lenis does it: the wheel and trackpad move
 * toward where you sent them over a few frames instead of in fixed jumps. The
 * editor scrolls itself and is left alone; this is the lists and pages.
 */
/**
 * A page with a side column docked at its right edge, full height, its
 * hairline on the left, as a book's panel in Media and the reader sit: the
 * page's own column scrolls by itself at the left (on the same left edge as
 * the line above), the side column holds still and scrolls inside itself
 * only when it holds more than the window. For a `Page` with `dock`.
 */
export function Docked({ side, children }: { side: ReactNode; children: ReactNode }): React.JSX.Element {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  useSmooth(box)
  useScrollEnds(box)
  return (
    <div className="page-dock" data-page-dock>
      <div className="page-dock-main">
        <div ref={setBox} className="page-dock-scroll" data-page-dock-scroll>
          <div className="page-dock-column">{children}</div>
        </div>
        <BackToTop target={box} />
      </div>
      {side}
    </div>
  )
}

export function SmoothScroll({ children, wide = false, fit = false, dock = false, beside }: { children: ReactNode; wide?: boolean; fit?: boolean | 'columns'; /** The page's own columns run to the bar, each giving `--page-top` itself (Books). */ dock?: boolean; /** Drawn over the box, not in it, given the box: a page's contents. */ beside?: (box: HTMLDivElement | null) => ReactNode }): React.JSX.Element {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  useSmooth(box)
  useScrollEnds(box)
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {beside?.(box)}
      {/* A page never scrolls sideways: whatever pokes past it (a hover light left at an old width) is clipped (24 Nov). */}
      {/* data-page-scroll: a page's own scroller, with no foot of its own; it runs under the pane's one foot (main.css, PaneFoot). */}
      <div ref={setBox} data-page-scroll="" className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        {/* Room under the last line for the floating "Top" button, so it never sits on the page's last words; with "New"
            floating, "Top" stands over New at the page's end, so the room is New's and Top's together (main.css). */}
        <div className={cn(!wide && 'page-column', !dock && 'pt-(--page-top)', fit && 'flex flex-col', fit === 'columns' ? '@[34rem]/page:h-full' : fit ? 'h-full' : 'pb-[max(4rem,var(--mf-corner-room,0px))]')}>
          {/* Where a page's floating switch stands when its foot has no room for it: above everything (tab-chips.tsx FloatingSwitch). */}
          <div data-float-slot="" className="contents" />
          {children}
        </div>
      </div>
      {/* More of the page under the window's foot: the sidebar's round ↓, over the Day/Week/Month/Year switch where it
          floats (the owner, 16 Dec: "like the sidebar these pages need the little arrow button that indicates you can scroll down"). */}
      <MoreBelow target={box} overSwitch />
      <BackToTop target={box} />
    </div>
  )
}

/**
 * A box's children as they are laid out: a `display: contents` box draws no box of its own (its rect is empty), so its
 * own children stand in its place. Read as a child, the Inbox's list inside one (captures-view.tsx `data-keeps`) was
 * passed over, the page was taken to end at the line above it, called a fit and held still (the owner, 19 Dec: "why
 * cant i scroll here anymore").
 */
function drawnChildren(el: Element): Element[] {
  return [...el.children].flatMap((child) => (getComputedStyle(child).display === 'contents' ? drawnChildren(child) : [child]))
}

/**
 * Where the last thing a scrolling box shows really ends: down the child that
 * reaches lowest, until a line of words, a box that clips or scrolls itself,
 * or a list given its full height (a long list draws only the rows in view).
 * Padding and margins below it are air, not content, except a VirtualList's: its padding is the rows it has not drawn.
 */
function contentEnd(box: HTMLElement): number {
  let el: Element = box
  for (let depth = 0; depth < 60; depth++) {
    if (el !== box) {
      const css = getComputedStyle(el)
      // A VirtualList ends where its last row does, drawn or not: it keeps the room of the rows it has not drawn as its
      // padding (it has no height of its own since 28 Oct), and read down to its lowest drawn row, its end, and so the
      // hold, hung on which rows were drawn, while the hold itself changes what is drawn (it puts the box back at its
      // top). A project whose list just fits had Done, its month and the ↓ come and go every second (the owner's "dev",
      // 18 Dec); a list held still with its last rows not drawn could never be scrolled to them.
      if (css.overflowY !== 'visible' || (el as HTMLElement).style?.height || el.hasAttribute('data-vlist')) break
      if ([...el.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim())) {
        return el.getBoundingClientRect().bottom - parseFloat(css.paddingBottom) - parseFloat(css.borderBottomWidth)
      }
    }
    let next: Element | null = null
    let lowest = -Infinity
    for (const child of drawnChildren(el)) {
      const rect = child.getBoundingClientRect()
      if (rect.height && rect.bottom > lowest) (lowest = rect.bottom, next = child)
    }
    if (!next) break
    el = next
  }
  return el.getBoundingClientRect().bottom
}

/**
 * How much of a box's height a row can really be seen in: not the strip at its foot that floats over it (the
 * Day/Week or Today/Upcoming switch, "New", the copy pill). Counted as room, a list whose last task sat under the
 * switch was called a fit, so the box stopped scrolling and that task could never be reached (the owner, 9 Dec).
 */
function shownHeight(box: HTMLElement): number {
  const rect = box.getBoundingClientRect()
  const root = document.documentElement
  // The room every page keeps at its foot for what floats there (main.css, [data-new-room]::after).
  const rem = parseFloat(getComputedStyle(root).fontSize) || 16
  const keep = root.matches('[data-new-float], [data-collect-on]') ? parseFloat(getComputedStyle(root).getPropertyValue('--mf-new-room')) || 3.5 * rem : 2.5 * rem
  // Only a page's own scroller keeps that room; a list in a panel or a popover has nothing floating over its foot.
  let bottom = rect.bottom - (box.matches('[data-page-scroll], [data-new-room]') ? keep : 0)
  for (const float of document.querySelectorAll(ON_FOOT)) {
    const over = float.getBoundingClientRect()
    if (over.height && over.top < rect.bottom && over.bottom > rect.top && over.left < rect.right && over.right > rect.left) bottom = Math.min(bottom, over.top - 8)
  }
  return Math.max(0, bottom - (rect.top + box.clientTop))
}

/**
 * A box scrolls only when what it shows does not fit: room left at its foot
 * (a page's bottom padding, an empty state's air) never makes it scroll, so
 * no scrollbar shows and no wheel moves a page that has nothing more to show.
 */
function useScrollOnlyWhenNeeded(box: HTMLElement | null): void {
  useEffect(() => {
    if (!box) return
    let frame = 0
    const check = (): void => {
      frame = 0
      const over = box.scrollHeight - box.clientHeight
      const fits = over > 1 && contentEnd(box) - (box.getBoundingClientRect().top + box.clientTop) + box.scrollTop <= shownHeight(box) + 1
      if (fits === (box.style.overflowY === 'hidden')) return
      if (fits) {
        smooth.get(box)?.scrollTo(0, { immediate: true })
        box.scrollTop = 0
      }
      box.style.overflowY = fits ? 'hidden' : ''
      // Still the box its lists scroll in, said so for whoever looks for it by its overflow (lib/note-place.ts scrollerOf).
      box.toggleAttribute('data-scroll-held', fits)
    }
    const soon = (): void => void (frame ||= requestAnimationFrame(check))
    const watch = new ResizeObserver(soon)
    watch.observe(box)
    const content = box.firstElementChild
    if (content) watch.observe(content)
    if (content?.firstElementChild) watch.observe(content.firstElementChild)
    // A list that changes inside a box of fixed height (a panel filled to its foot) changes no size above it.
    const changes = new MutationObserver(soon)
    changes.observe(box, { childList: true, subtree: true })
    soon()
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      changes.disconnect()
      box.style.overflowY = ''
      box.removeAttribute('data-scroll-held')
    }
  }, [box])
}

/** The root's smooth-scroll word changing (lib/haligtree.ts sets it from Settings). */
const watchSmoothSetting = (changed: () => void): (() => void) => {
  const watch = new MutationObserver(changed)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-smooth-scroll'] })
  return () => watch.disconnect()
}

/** Whether pages glide when scrolled (Settings' smoothScroll), kept live: the note menu's tick reads it. */
export const useSmoothScrollOn = (): boolean => useSyncExternalStore(watchSmoothSetting, () => document.documentElement.dataset.smoothScroll !== 'off')

/** The same easing on any scrolling box, whose first child is what scrolls. */
export function useSmooth(box: HTMLElement | null): void {
  useScrollOnlyWhenNeeded(box)
  // "Smooth scrolling" in a note's "…" menu (Settings' smoothScroll, said on the root): off, the box scrolls as the Mac does.
  const plain = useSyncExternalStore(watchSmoothSetting, () => document.documentElement.dataset.smoothScroll === 'off')
  useEffect(() => {
    const wrapper = box
    if (!wrapper || still() || plain) return
    // A box inside the page that can still scroll the way the wheel goes (a
    // sample excerpt, a GIF grid, a list in a panel) takes the wheel itself;
    // the page only moves once that box is at its end.
    // naiveDimensions: its end is read from the box each time, never from sizes it noted. Noted sizes are taken again
    // only when the box or its first child changes size, so room added at the foot by anything else (the spacer for
    // "New", [data-new-room]::after, put on the box itself on its first scroll) left its end short: the first push
    // past a page's foot then scrolled the page back up by what it missed, about 94px (qa/overscroll-together.mjs).
    const lenis = new Lenis({ wrapper, content: wrapper.firstElementChild as HTMLElement, lerp: 0.14, smoothWheel: true, allowNestedScroll: true, naiveDimensions: true,
      // Nothing past the fold (useScrollOnlyWhenNeeded): the wheel leaves it be.
      virtualScroll: () => wrapper.style.overflowY !== 'hidden' })
    // Anything that moves this box itself goes through Lenis, or the two fight.
    smooth.set(wrapper, lenis)
    // Ticks only while a glide is under way. The box and the glow keep running
    // while hidden (they never throttle), so a loop that never stops would
    // spend every frame of the day on a window nobody can see.
    let frame = 0
    let idle = 0
    const loop = (time: number): void => {
      lenis.raf(time)
      idle = lenis.isScrolling ? 0 : idle + 1
      frame = idle > 2 ? 0 : requestAnimationFrame(loop)
    }
    const wake = (): void => {
      idle = 0
      if (frame) return
      // Its clock starts again from here: asleep, Lenis kept the time of its last frame, so the first frame after a rest
      // was seconds long and a glide asked of it (glideTo: J past a list's foot, G) was over in that one frame, a jump.
      lenis.time = 0
      frame = requestAnimationFrame(loop)
    }
    const off = lenis.on('virtual-scroll', wake)
    const scrollTo = lenis.scrollTo.bind(lenis)
    lenis.scrollTo = (...args) => {
      scrollTo(...args)
      wake()
    }
    return () => {
      off()
      cancelAnimationFrame(frame)
      smooth.delete(wrapper)
      lenis.destroy()
    }
  }, [box, plain])
}
const smooth = new WeakMap<HTMLElement, Lenis>()

/**
 * Brings a scrolling box to `top`: a glide with Motion on (through the box's own
 * smooth scrolling, so the two never fight), there at once with it off.
 */
/** Straight to a place, no glide: through the box's smooth scrolling when it has one, which otherwise takes a plain scrollTop back to where it was heading. */
export function jumpTo(box: HTMLElement, top: number): void {
  const lenis = smooth.get(box)
  // Measured afresh first: a list just drawn (Back onto a page whose list was swapped out) is taller than the smooth
  // scroller last measured, which held the jump to its old, shorter end, so Back showed the list's top for a third of a
  // second and then jumped to the place (the owner, 30 Nov: "the page glitches when trying to show you where you were").
  if (lenis) (lenis.resize(), lenis.scrollTo(top, { immediate: true, force: true }))
  else box.scrollTop = top
}
/**
 * A list following the row the keys or a new line are on, aimed again as often as that row moves. On a box that scrolls
 * smoothly, its own easing, the wheel's: each frame a share of the way left, so a new aim mid-way carries on at the same
 * pace (glideTo's timed curve starts again from rest at each aim, and the 0.4s fast-out one on such a box covered half the
 * way in its first 50ms). Elsewhere glideTo; there at once with Motion off, Reduce motion or "Smooth scrolling" off,
 * never the fade glideTo gives those, which on each J would blink the list.
 */
export function followTo(box: HTMLElement, top: number): void {
  const lenis = smooth.get(box)
  if (!glides()) jumpTo(box, top)
  else if (lenis) lenis.scrollTo(top)
  else if (Math.abs(top - box.scrollTop) >= 1) glideTo(box, top)
}
/** The glide each box is making, stopped by the next one asked of it or by the person taking the scroll. */
const gliding = new WeakMap<HTMLElement, () => void>()
/**
 * A scroll the app makes never jumps (the user's hard rule, 21 Nov): a glide drawn frame by frame, eased in and out,
 * about 0.8 ms a pixel (a screenful in about half a second, never more than 650 ms however far); with Motion off or
 * Reduce motion, the box fades out and back in at its new place. Drawn here and not by the browser's smooth scroll:
 * that one is off with "Smooth scrolling" off, and a list keeping its place as rows above it are measured (VirtualList)
 * set the scroll mid-glide, which ended it there and left the rest a jump. Here the glide moves with such a shift.
 */
export function glideTo(box: HTMLElement, top: number): void {
  const lenis = smooth.get(box)
  gliding.get(box)?.()
  if (still()) {
    const out = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'ease-in-out' })
    out.onfinish = () => {
      if (lenis) lenis.scrollTo(top, { immediate: true, force: true })
      else box.scrollTop = top
      box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-in-out' })
    }
    return
  }
  if (lenis) {
    // Sent to the foot (G): the foot wherever it is by the time the glide lands, as the plain glide below does it. A page
    // whose lower parts are drawn or sized as they come into view (the Feed, Powers, Stats, Sources: about 90px of
    // room was added on the way) is longer than it was at the press, and a glide to the old foot stopped short of it.
    const toFoot = top >= box.scrollHeight - box.clientHeight - 1
    let more = 3
    const go = (to: number, duration: number): void =>
      lenis.scrollTo(to, { duration, onComplete: () => { if (toFoot && more-- > 0 && box.scrollHeight - box.clientHeight - box.scrollTop > 2) go(box.scrollHeight - box.clientHeight, 0.25) } })
    return go(top, 0.4)
  }
  let from = box.scrollTop
  let to = Math.max(0, Math.min(top, box.scrollHeight - box.clientHeight))
  const far = Math.abs(to - from)
  if (far < 1) return
  let time = Math.min(650, Math.max(280, far * 0.8))
  let start = performance.now()
  let wrote = from
  let frame = 0
  // Sent to the foot (G): the foot wherever it is by then. A page whose lower parts are drawn as they come into view
  // (Home) grows on the way down, and a glide to where the foot was stopped halfway.
  const toFoot = top >= box.scrollHeight - box.clientHeight - 1
  let more = 3
  const stop = (): void => {
    cancelAnimationFrame(frame)
    gliding.delete(box)
    for (const kind of ['wheel', 'pointerdown', 'touchstart'] as const) box.removeEventListener(kind, stop)
  }
  const step = (now: number): void => {
    // Rows above measured mid-glide moved the scroll by as much to keep the view still: the glide moves with them.
    const shift = box.scrollTop - wrote
    from += shift
    to = toFoot ? box.scrollHeight - box.clientHeight : to + shift
    const done = Math.min(1, (now - start) / time)
    box.scrollTop = from + (to - from) * (0.5 - Math.cos(Math.PI * done) / 2)
    wrote = box.scrollTop
    if (done < 1) frame = requestAnimationFrame(step)
    // Grew again as the glide landed: on to the new foot, a short glide on from here (a few times at most).
    else if (toFoot && more-- > 0 && box.scrollHeight - box.clientHeight - box.scrollTop > 2) (from = box.scrollTop), (start = now), (time = 280), (frame = requestAnimationFrame(step))
    else stop()
  }
  // The person's own scroll or press takes over at once.
  for (const kind of ['wheel', 'pointerdown', 'touchstart'] as const) box.addEventListener(kind, stop, { passive: true })
  gliding.set(box, stop)
  frame = requestAnimationFrame(step)
}

/**
 * Back to the top, once you are far enough down for it to be a trip: a small
 * button that rises in at the bottom right of the scrolling area it watches,
 * and glides you back. Gone again at the top.
 */
export function BackToTop({ target }: { target: HTMLElement | null }): React.JSX.Element {
  const [shown, setShown] = useState(false)
  // In a narrow column (the list beside a note) the arrow alone: two "Top"s side by side read as one word said twice (11 Nov).
  const [narrow, setNarrow] = useState(false)
  const strip = useRef<HTMLDivElement>(null)
  // Sharp over the pane's soft foot once it has risen into place, as Tasks' bar is (blur-edge.tsx clearOfFoot).
  const button = useRef<HTMLButtonElement>(null)
  // As it is now: its way out ends the same as its way in, and is drawn with the last words it was given (`shown`), so the
  // place it had left was cut out of the soft foot again and stayed: "pend" of "independent", sharp in Gems' foot (22 Dec).
  const shownNow = useRef(shown)
  shownNow.current = shown
  useEffect(() => {
    const el = button.current
    if (!shown || !el || !strip.current) return void clearOfFoot(el, false)
    // The pane made wider or narrower moves it along its foot: told again.
    const watch = new ResizeObserver(() => clearOfFoot(el, true))
    watch.observe(strip.current)
    return () => (watch.disconnect(), clearOfFoot(el, false))
  }, [shown])
  const [lift, setLift] = useState(0)
  // Beside the round ↓ "More below" in the same panel: on its line and its size, never a second round button set
  // higher and bigger a few rows away (the owner, 17 Dec, the Inbox's foot: "does this look right to you"). Over the
  // floating "New" it still stands above that instead.
  const [pair, setPair] = useState<number | null>(null)
  useEffect(() => {
    const box = target
    setShown(false)
    if (!box) return
    // The scroll read in the scroll event itself, where the page is already laid out, with the box's height kept
    // from its resizes: read in the next frame's callback instead, after pages and rows had changed, it made the
    // whole page lay itself out again in the middle of a fast scroll.
    // Its height first read when the size watch tells of it, once laid out: read here, as the page mounted, it laid it all out there and then.
    let height = Infinity
    const sized = new ResizeObserver(() => ((height = box.clientHeight), setNarrow(box.clientWidth < 512)))
    sized.observe(box)
    // In the window's bottom right corner the floating "New" (home.tsx [data-new-float]) has it: "Top" stands just
    // over it there, never on it. Read once as it is about to show, while it is not yet on screen, so it never jumps.
    let was = false
    const check = (): void => {
      const on = box.scrollTop > height * 1.5
      if (on && !was) {
        const more = strip.current?.parentElement?.querySelector<HTMLElement>(':scope > [data-more-below]')
        setPair(more ? parseFloat(more.style.bottom) || 0 : null)
        // The button's own box: the page root wears data-new-float too (main.css), and measured as the whole window it never lifted.
        const fab = document.querySelector('div[data-new-float]')?.getBoundingClientRect()
        const mine = strip.current?.getBoundingClientRect()
        setLift(fab && mine && mine.right > fab.left && mine.left < fab.right && Math.abs(mine.bottom - fab.bottom) < 48 ? fab.height + 8 : 0)
      }
      was = on
      setShown(on)
    }
    box.addEventListener('scroll', check, { passive: true })
    return () => (box.removeEventListener('scroll', check), sized.disconnect())
  }, [target])
  return (
    // Bottom right, in a strip of its own, so the spring can own the button's transform.
    // Over a bar floated at the foot (main.css [data-docked]), it rises above the bar.
    <div ref={strip} data-back-to-top className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-end pr-5" style={lift ? { bottom: `calc(1.25rem + ${lift}px)` } : pair !== null ? { bottom: `${pair}px` } : undefined}>
    <AnimatePresence>
      {shown && (
        <motion.button
          ref={button}
          type="button"
          aria-label="Back to top"
          onAnimationComplete={() => shownNow.current && clearOfFoot(button.current, true)}
        
          // It shows mid-scroll, so the whole transform is animated, off the
          // main thread; it grows from its own corner, and goes quicker than it came.
          initial={{ opacity: 0, transform: shift('translateY(8px) scale(0.95)') }}
          animate={{ opacity: 1, transform: shift('translateY(0px) scale(1)') }}
          exit={{ opacity: 0, transform: shift('translateY(8px) scale(0.95)'), transition: { duration: 0.14, ease: EASE } }}
          transition={{ duration: 0.22, ease: EASE }}
          style={{ transformOrigin: 'bottom right' }}
          // A press keeps the keys where they were and wears no ring; Tab still reaches it, with the ring.
          onMouseDown={(event) => event.preventDefault()}
          // A glide however far (never longer than glideTo's 650 ms, so never a wait); a fade with Motion off. It jumped
          // most of the way before: the hard rule is that nothing jumps.
          onClick={() => target && glideTo(target, 0)}
          className={`${FLOAT_PILL} ${narrow ? 'size-7 shrink-0 justify-center rounded-full' : 'h-7 rounded-md pr-3 pl-2.5'}`}
        >
          <ArrowUp className="size-3.5" />{!narrow && ' Top'}
        </motion.button>
      )}
    </AnimatePresence>
    </div>
  )
}

// Dressed like the app's other floating controls: the popover surface, a
// hairline edge, the shared panel shadow, the text size of every control. Round with only an icon; with a word, a button's corners.
const FLOAT_PILL = 'pointer-events-auto flex cursor-pointer items-center gap-1.5 border bg-popover text-control text-muted-foreground shadow-(--mf-panel-shadow) transition-colors hover:bg-accent hover:text-foreground'

/**
 * "More below": a small round ↓ at the foot of a panel that scrolls, shown
 * only while there is more under its fold (Arc's sidebar does this), so the
 * part under the fade is never taken for the end. Pressed (or ↵ with it in
 * focus), the panel goes down a screenful; at the end it goes. Put beside the
 * scrolling box, inside the same positioned panel, its foot at the panel's.
 */
/**
 * Where a scroller's words stand across it: down through the wrappers as wide as it to the first narrower column, or the
 * span of several side by side. Overlays (absolute or fixed) and empty boxes count for nothing.
 */
function columnOf(box: HTMLElement): { left: number; width: number } {
  const whole = box.getBoundingClientRect()
  let at: Element = box
  for (let depth = 0; depth < 6; depth++) {
    const kids = [...at.children].filter((one) => { const r = one.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !/absolute|fixed/.test(getComputedStyle(one).position) })
    if (!kids.length) break
    const left = Math.min(...kids.map((one) => one.getBoundingClientRect().left))
    const right = Math.max(...kids.map((one) => one.getBoundingClientRect().right))
    if (right - left < whole.width - 2 || kids.length > 1) return { left, width: right - left }
    at = kids[0]
  }
  return { left: whole.left, width: whole.width }
}

export function MoreBelow({ target: given, foot = 12, overSwitch = false }: { /** The box, or a ref to it set by the time the pill mounts beside it. */ target: HTMLElement | null | React.RefObject<HTMLElement | null>; /** Its gap above the box's foot. */ foot?: number
  /** A page's own scroller: where a switch floats on its foot (Day Week Month Year, tab-chips.tsx FloatingSwitch), the ↓
   * stands over it, centred above it, never on it. */
  overSwitch?: boolean }): React.JSX.Element {
  // A ref is read once mounted, when it is set.
  const boxOf = (): HTMLElement | null => (given && 'current' in given ? given.current : given)
  const [below, setBelow] = useState(false)
  // Over the box's own foot and centred on it, wherever it sits in the panel (a footer under it, a column beside it).
  const [place, setPlace] = useState<React.CSSProperties>({ left: 0, right: 0, bottom: foot })
  const placeNow = useRef<() => void>(() => undefined)
  useEffect(() => {
    const box = boxOf()
    setBelow(false)
    if (!box) return
    // Read in the scroll event and when the box or what is in it changes size (a section read in late, a fold opened),
    // never on a timer; a few pixels short of the end counts as the end. A page whose words fit is held still
    // (useScrollOnlyWhenNeeded: overflow hidden), its padding still past the fold: nothing more is below it then.
    const check = (): void => setBelow(box.style.overflowY !== 'hidden' && box.scrollHeight - box.scrollTop - box.clientHeight > 8)
    const place = (): void => {
      const frame = box.offsetParent as HTMLElement | null
      if (!frame) return
      const under = frame.clientHeight - box.offsetTop - box.offsetHeight
      let lift = foot
      // Over a switch floating on the box's foot: the ↓ goes just above its top, so the two stand one over the other.
      if (overSwitch) {
        const at = box.getBoundingClientRect()
        for (const one of document.querySelectorAll<HTMLElement>(ON_FOOT)) {
          const pill = one.getBoundingClientRect()
          if (pill.height && pill.left < at.right && pill.right > at.left && pill.top < at.bottom && pill.bottom > at.top) lift = Math.max(lift, at.bottom - pill.top + 8)
        }
      }
      // Centred on the words, not the box: a column narrower than its scroller (Settings' beside its "Settings on this
      // page") put the ↓ under the list of sections (the owner, 16 Dec: "not centered in the content").
      const own = box.getBoundingClientRect()
      const words = columnOf(box)
      const next = { left: box.offsetLeft + (words.left - own.left), width: words.width, bottom: under + lift }
      // The same place: nothing is drawn again (a list whose rows open or fold tells it on every frame).
      setPlace((was) => (was.left === next.left && was.width === next.width && was.bottom === next.bottom ? was : next))
      // The box's own empty strip (main.css [data-more-room]) reaches up to the ↓ where it now stands.
      box.style.setProperty('--mf-pill-foot', `${lift}px`)
    }
    placeNow.current = place
    // Drawn in the frame the box is laid out in (lib/before-paint.ts says why): left to React's own time, the ↓ stood off
    // the middle by half of what a resized window gained, for a frame or more (22 Dec frames).
    // What is below is read before the box is written on, so the page is laid out once, not twice.
    const sized = new ResizeObserver(() => flushSync(() => (check(), place())))
    sized.observe(box)
    for (const one of box.children) sized.observe(one)
    // A part put in later (a list read in) is watched too; and the box held still or let scroll again.
    const added = new MutationObserver(() => { for (const one of box.children) sized.observe(one); check() })
    added.observe(box, { childList: true, attributes: true, attributeFilter: ['style'] })
    box.addEventListener('scroll', check, { passive: true })
    // A switch comes, goes or moves to the page's top (tab-chips.tsx keepRoom says so).
    if (overSwitch) window.addEventListener('mf-float-switch', place)
    // Its own lane: the box empties the strip the round ↓ stands in (main.css [data-more-room]), so it is never on a
    // row's words or a field ("Emmy ↓ether", an event's end "03:2↓"), wherever it floats. Each box had its own fade,
    // or none, and the ↓ sat on whatever that fade left half inked (13 Dec frames).
    box.setAttribute('data-more-room', '')
    box.style.setProperty('--mf-pill-foot', `${foot}px`)
    return () => (box.removeEventListener('scroll', check), window.removeEventListener('mf-float-switch', place), sized.disconnect(), added.disconnect(), box.removeAttribute('data-more-room'), box.removeAttribute('data-more-below-on'))
  }, [given, foot, overSwitch]) // eslint-disable-line react-hooks/exhaustive-deps
  // Said on the box while the ↓ shows, so its strip is emptied only then: at the end of the box its last row is whole.
  // Placed again as it comes, by then over a switch drawn after the box was first measured.
  useEffect(() => void (below && placeNow.current(), boxOf()?.toggleAttribute('data-more-below-on', below)), [below, given]) // eslint-disable-line react-hooks/exhaustive-deps
  // Sharp over the pane's soft foot, as "Top" and "New" are (blur-edge.tsx clearOfFoot): the foot's blur lay over it, so
  // it read dim and borderless beside a sharp "New" (the owner, 18 Dec: "one is being covered by the blur").
  const arrow = useRef<HTMLButtonElement>(null)
  // As it is now, for the end of its way out (BackToTop says why).
  const belowNow = useRef(below)
  belowNow.current = below
  useEffect(() => {
    const el = arrow.current
    if (!below || !el) return
    // Told again where it now stands as it is placed again (the pane resized, a switch under it). Read by the size
    // watch, after the window is laid out: read here at once, it made the window lay itself out in the middle of a
    // note opening (19 Dec trace, 103 ms).
    const watch = new ResizeObserver(() => clearOfFoot(el, true))
    watch.observe(el)
    // And as the box it stands under changes size: a list narrowed to stand beside a note keeps its place's numbers (centred
    // over the same box) and the ↓ its own size, so neither told it, and the foot kept a hole where it had stood over the
    // whole pane while the ↓ itself, now at the narrow list's middle, stood in the blur (folders, 19 Dec).
    const box = boxOf()
    if (box) watch.observe(box)
    return () => watch.disconnect()
  }, [below, place])
  // Let go only as it leaves, never as it is placed again: a list placed it anew at each row it measured, and until the
  // next frame the foot had no place for the ↓ standing on it (folders, 22 Dec).
  useEffect(() => {
    const el = arrow.current
    return () => clearOfFoot(el, false)
  }, [below])
  return (
    // data-floating: it floats over the rows it scrolls to, by design, as "New" does (a probe leaves such pairs be).
    <div data-more-below={below || undefined} data-floating="" style={place} className="pointer-events-none absolute z-20 flex justify-center">
      <AnimatePresence>
        {below && (
          <motion.button
            ref={arrow}
            type="button"
            aria-label="More below"
            onAnimationComplete={() => belowNow.current && clearOfFoot(arrow.current, true)}
            title="More below"
            // A fade with a 4px rise, never a pop: grown from 90% it read as a pop at the panel's foot.
            initial={{ opacity: 0, transform: shift('translateY(4px)') }}
            animate={{ opacity: 1, transform: shift('translateY(0px)') }}
            exit={{ opacity: 0, transform: shift('translateY(4px)'), transition: { duration: 0.16, ease: EASE } }}
            transition={{ duration: 0.2, ease: EASE }}
            // A press keeps the keys where they were and wears no ring (a ring stayed on it after a click); Tab still reaches it, with the ring.
            onMouseDown={(event) => event.preventDefault()}
            // A screenful less a little, so the last lines seen stay in sight as the next come up: a glide, or there at once with Motion off.
            onClick={() => {
              const box = boxOf()
              if (box) glideTo(box, Math.min(box.scrollTop + box.clientHeight * 0.85, box.scrollHeight - box.clientHeight))
            }}
            className={`${FLOAT_PILL} size-7 shrink-0 justify-center rounded-full`}
          >
            <ArrowDown className="size-3.5" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}

const NONE_KNOWN: SourceSummary[] = []
const noneKnown = (): Promise<SourceSummary[]> => Promise.resolve(NONE_KNOWN)
/** What you have typed before in a field, most used first, for its autocomplete. */
export function Remembered({ field, value, onChange, placeholder, className: given = 'field-sizing-content min-w-16 max-w-48 px-1.5 py-0.5', complete = true, onKeyDown, onBlur, onPaste, ...rest }: {
  field: 'attribution' | 'medium'
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
  /** Off, nothing is offered from the names used before: the welcome's lesson keeps your history out of it. */
  complete?: boolean
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & React.RefAttributes<HTMLInputElement>): React.JSX.Element {
  // The people (or works) already in the book, as the box's "- who" offers them (lib/source-rows.tsx): the one
  // suggestion list under the field while a name is typed, best first, ↑↓ to move, Tab or ↵ to take the whole
  // name; the rest of the first written in faint after what you typed, which → takes too. A name that is one you
  // know but for its capitals or a slip of a key ("Pink floyd", "Pnik Floyd") becomes that one as you leave the field.
  // The one read every field (and every page listing who and where) shares, asked again only as captures or gems change:
  // an arrow of its own here read the whole book once per field on every save.
  const all = useLive(complete ? sources.list : noneKnown, NONE_KNOWN, [complete], ['capture', 'item'])
  const values = all.filter((one) => one.field === field).map((one) => one.name)
  const typed = complete ? value.trim().toLowerCase() : ''
  const [focused, setFocused] = useState<'up' | 'down' | false>(false)
  // A field low in its window (quick capture's foot) opens its list above it.
  const sideOf = (input: HTMLInputElement): 'up' | 'down' => (input.getBoundingClientRect().top > window.innerHeight / 2 ? 'up' : 'down')
  const [shut, setShut] = useState<string | null>(null)
  const rows = focused && shut !== value ? sourceRows(all, field, value) : []
  const box = useRef<HTMLSpanElement>(null)
  const list = useRef<SuggestionListHandle>(null)
  const match = rows[0]?.label.toLowerCase().startsWith(typed) && rows[0].label.length > typed.length ? rows[0].label : undefined
  const ahead = match ? match.slice(value.length) : ''
  // A who with a name wears that person's face at its start: a click on it opens their page once they are in the
  // book, and adds a picture to a new name, as does a picture pasted in, or a right click.
  const person = field === 'attribution' ? value.trim() : ''
  const linked = !!person && values.includes(person)
  const className = person ? cn(given, 'pl-6') : given
  const known = (): string | undefined => {
    if (!typed) return undefined
    const same = values.find((one) => one.toLowerCase() === typed)
    if (same) return same
    // A different number is never a slip of a key: "The Law Book, p. 83" stays p. 83 beside a p. 93 used before.
    const digits = (text: string): string => text.replace(/\D/g, '')
    return typed.length >= 4 ? values.find((one) => digits(one) === digits(typed) && near(one.toLowerCase(), typed)) : undefined
  }
  const chip = (
    <span ref={box} className={cn('relative inline-grid [&>*]:col-start-1 [&>*]:row-start-1', /\bw-full\b/.test(className) && 'w-full')}>
      <input
        {...rest}
        onPaste={(event) => {
          const picture = person ? [...event.clipboardData.files].find((file) => file.type.startsWith('image/')) : undefined
          if (!picture) return onPaste?.(event)
          event.preventDefault()
          // A pasted file that will not open: the clipboard's own picture instead.
          void setAvatar(person, picture).then((done) => done || pasteAvatar(person))
        }}
        value={value}
        // Where the field stands read as you type, not as it is focused: quick capture's box may still be growing then.
        onChange={(event) => (setFocused(sideOf(event.currentTarget)), onChange(event.target.value))}
        aria-expanded={rows.length > 0}
        aria-autocomplete="list"
        onKeyDown={(event) => {
          const end = event.currentTarget.selectionStart === value.length
          if (ahead && end && event.key === 'ArrowRight') {
            event.preventDefault()
            chime('tap')
            onChange(match!)
            return
          }
          if (rows.length && !event.metaKey && !event.altKey && !event.ctrlKey) {
            // A name typed out whole is kept as typed: ↵ is the field's own then, and Tab still takes the one offered (task-input.tsx).
            const keys = event.key === 'Tab' && !event.shiftKey ? new KeyboardEvent('keydown', { key: 'Enter' }) : event.key === 'Enter' && values.some((one) => one.toLowerCase() === typed) ? null : event.nativeEvent
            if (keys && list.current?.onKeyDown({ event: keys } as never)) return (event.preventDefault(), event.stopPropagation(), chime('settled'))
            if (event.key === 'Escape') return (event.preventDefault(), event.stopPropagation(), setShut(value))
          }
          onKeyDown?.(event)
        }}
        onFocus={(event) => (setFocused(sideOf(event.currentTarget)), rest.onFocus?.(event))}
        onBlur={(event) => {
          setFocused(false)
          const fixed = known()
          if (fixed && fixed !== value.trim()) onChange(fixed)
          onBlur?.(event)
        }}
        placeholder={placeholder}
        className={cn('rounded-md bg-transparent text-muted-foreground outline-none placeholder:text-muted-foreground hover:bg-accent/50 focus:bg-accent/50 focus:text-foreground', className, ahead && 'min-w-0')}
      />
      {/* The rest of the name, faint, after the typed part: it sits under the
          input's own text and gives the field its width. */}
      {ahead && (
        // Only the field's spacing and type: its border and fill drawn again
        // read as a second field on top of the first.
        <span aria-hidden className={cn('pointer-events-none overflow-hidden whitespace-pre', className.split(/\s+/).filter((one) => /^(p[xylrtb]?-|text-(xs|sm|meta|control|body|base|lg)$|font-|leading-|tracking-)/.test(one)).join(' '), /\bborder\b/.test(className) && 'border border-transparent')}>
          <span className="invisible">{value}</span><span className="text-muted-foreground">{ahead}</span>
        </span>
      )}
      {person && (
        <Tip label={linked ? `Open ${person}’s page` : 'Add a picture… or paste one in'}>
          <button type="button" data-who-avatar data-who-linked={linked || undefined} tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={() => (linked ? (chime('open'), openSource('attribution', person)) : void pickAvatar(person))}
            className="z-10 ml-1 cursor-pointer self-center justify-self-start rounded-full transition-transform hover:scale-110">
            <Avatar name={person} size={16} />
          </button>
        </Tip>
      )}
      {rows.length > 0 && (
        // The editor's own list (note-link-menu.tsx NoteList), under the field, as a task's # list is (task-input.tsx).
        <FieldOffers data-source-offers="" field={box} up={focused === 'up'}>
          <NoteList ref={list} items={rows} command={(item) => (chime('settled'), setShut(item.label), onChange(item.label))} />
        </FieldOffers>
      )}
    </span>
  )
  return field === 'attribution' ? <PersonMenu name={person}>{chip}</PersonMenu> : chip
}

/**
 * A quote is someone's words, so its who is never cleared by a slip: emptied,
 * the name goes back and a notice asks first, with "Clear it" (and Undo after).
 */
export const askClearWho = (name: string, clear: () => Promise<unknown>, putBack: () => void): void => {
  putBack()
  chime('nope')
  toast(`A quote keeps who said it. Clear ${quoted(name, 80)} anyway?`, undefined, 'warning', {
    label: 'Clear it', key: 'C',
    run: () => void clear().then(() => (chime('off'), toast(`Cleared ${name}`, undefined, 'success')))
  })
}

/**
 * Who said it, asked in place: one key from a search result opens it, Enter
 * keeps it, Escape leaves it as it was. "Unattributed" beside it, as the sheet
 * asking for a gem's source has: not known is an answer, never asked again.
 */
export function AskWho({ id, initial = '', onDone }: { id: string; initial?: string; onDone: (who?: string) => void }): React.JSX.Element {
  // Starts from the name it has, so a fix is an edit rather than a retype.
  const [who, setWho] = useState(initial)
  const keep = (name: string): void => {
    void haligtree.setCapture(id, 'attribution', name || null)
    onDone(name)
  }
  return (
    <div data-ask-who className="flex items-center gap-1">
      <Remembered
        autoFocus
        field="attribution"
        value={who}
        onChange={setWho}
        placeholder="Who said it?  ↵"
        className="min-w-0 flex-1 px-1.5 py-0.5 text-control"
        onBlur={() => onDone()}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') onDone()
          if (event.key !== 'Enter') return
          event.preventDefault()
          // Emptied and Enter clears it: a wrong name can be taken off, once asked.
          if (!who.trim() && initial.trim()) return void (askClearWho(initial.trim(), () => haligtree.setCapture(id, 'attribution', null), () => setWho(initial)), onDone(initial.trim()))
          keep(who.trim())
        }}
      />
      {/* Pressed without taking the focus from the field, so its blur does not close the line first. */}
      <button type="button" data-ask-who-unattributed className="shrink-0 cursor-pointer rounded-md px-2 py-0.5 text-meta text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground"
        onPointerDown={(event) => event.preventDefault()} onClick={() => keep(UNATTRIBUTED)}>{UNATTRIBUTED}</button>
      {/* Never a quote at all: a note again, with Undo, and the line closes. */}
      <button type="button" data-ask-who-not-quote className="shrink-0 cursor-pointer rounded-md px-2 py-0.5 text-meta text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground"
        onPointerDown={(event) => event.preventDefault()} onClick={() => void call<{ kind: string; fields: string | null } | null>('notes:kind', 'captures', id, 'note').then((was) => { onDone(); if (was) (chime('retag'), toast('Not a quote: kept as a note of yours', () => void call('notes:kind:undo', 'captures', id, was))) })}>Not a quote</button>
    </div>
  )
}

/**
 * A label on hover, shadcn's tooltip rather than the system's: says what a
 * button does, and its key if it has one.
 */
/**
 * Where the tips inside open, when a place says so: the session timer under
 * the notch opens them below, and keeps them out of the notch's band at the
 * top of the screen (`clearTop`), where they could not be read.
 */
export const TipPlace = createContext<{ side?: 'top' | 'bottom'; clearTop?: number; /** Room kept from the edges, for a window whose edge is a card's (the session timer): a tip sits inside it, never against it. */ inset?: number; /** Told as a tip opens and closes, for a window to make room for it. */ onShow?: (open: boolean) => void }>({})

/**
 * What a trigger around a tip hands it (a right-click menu's `asChild`, a popover's): its handlers and its ref, passed
 * on to the control. Without them a row inside a tip inside a right-click menu never opened its menu, so a sidebar
 * group's "Rename…" could not be reached (qa/group-rename.mjs).
 */
type Handed = Omit<React.HTMLAttributes<HTMLElement>, 'children'> & { ref?: React.Ref<HTMLElement> }

/**
 * How much of this window's top the Mac's menu bar covers: a window (a card, the box) carried up to the top of the
 * screen has its top under the bar, and a tip opened there was hidden under it (25 Nov). The screen's free area starts
 * below the bar (`availTop`); a tip keeps that much clear, so it opens below its control instead.
 */
const underMenuBar = (): number => Math.max(0, Math.round(((window.screen as Screen & { availTop?: number }).availTop ?? 0) - window.screenY))

export function Tip({ label: given, offset, side, children, ...handed }: { label: ReactNode; /** Space between the tip and its control, for a control that grows on hover. */ offset?: number; /** Where it opens: above unless said; a menu line's opens to its right. */ side?: 'top' | 'right' | 'bottom' | 'left'; children: React.ReactElement<{ 'aria-label'?: string; children?: ReactNode }> } & Handed): React.JSX.Element {
  // Its keys as you press them now, if you changed them in Settings.
  useKeyChanges()
  const label = typeof given === 'string' ? withKeys(given) : given
  // No words is a tip that stays shut, never the control bare: the control must
  // keep the same parents whether its tip has words or not. A tip that went
  // quiet as a menu opened (a folder's row, while its menu is up) dropped the
  // tooltip around it, so React made the row, and the right-click menu's
  // trigger inside it, anew; the new trigger had forgotten the pointer and the
  // menu opened at 0,0, the window's corner (qa/menu-anchor.mjs).
  if (!label) return <Tipped label="" offset={offset} side={side} handed={handed}>{children}</Tipped>
  // A plain-text tip names an icon-only button, so it can be read out, not
  // only hovered. A button with words of its own keeps them as its name.
  const worded = Children.toArray(children.props.children).some((child) => typeof child === 'string' || typeof child === 'number')
  // Words deeper in it (an icon, then a name in a span) come first in what is read out, the tip after them: the tip
  // alone hid them, so a button that shows “Sandbox” was read as something else, and saying “Sandbox” to it did nothing.
  const wordsIn = (node: ReactNode): string => Children.toArray(node).map((one) => (typeof one === 'string' || typeof one === 'number' ? String(one) : isValidElement<{ children?: ReactNode }>(one) && typeof one.type === 'string' ? wordsIn(one.props.children) : '')).join(' ').replace(/\s+/g, ' ').trim()
  const words = wordsIn(children.props.children)
  // A plain span or div so named is a mark (a repeat sign, a colour bar):
  // read out as a picture with that name, since a name on a bare span is skipped.
  const mark = (children.type === 'span' || children.type === 'div') && !(children.props as { role?: string }).role && !words
  const name = typeof label !== 'string' ? '' : words && !label.toLowerCase().includes(words.toLowerCase()) ? `${words}, ${label}` : label
  const named = name && !worded && !children.props['aria-label'] ? cloneElement(children, { 'aria-label': name, ...(mark ? { role: 'img' } : {}) } as object) : children
  return <Tipped label={label} offset={offset} side={side} handed={handed}>{named}</Tipped>
}

/**
 * A tip never repeats what the control already shows: worded the same as its
 * visible words it stays shut, and "Settings  ⌘," over a row that says
 * Settings shows only ⌘,. Checked on opening, so a row that is an icon at one
 * width and words at another gets its tip only when it needs one.
 */
function Tipped({ label, offset, side, handed: { ref: outer, ...handed } = {}, children }: { label: ReactNode; offset?: number; side?: 'top' | 'right' | 'bottom' | 'left'; handed?: Handed; children: React.ReactElement }): React.JSX.Element {
  const trigger = useRef<HTMLButtonElement>(null)
  // The tip's own ref and the one handed to it, both given the control; kept steady, as Radix stores the trigger it is given.
  const both = useCallback((el: HTMLButtonElement | null) => {
    trigger.current = el
    if (typeof outer === 'function') outer(el)
    else if (outer) (outer as React.RefObject<HTMLElement | null>).current = el
  }, [outer])
  const [open, setOpen] = useState(false)
  const place = useContext(TipPlace)
  // Words gone while it is up (a menu opened from its control): it shuts, and says so.
  useEffect(() => void (!label && open && (setOpen(false), place.onShow?.(false))), [label, open, place])
  // Kept as it closes, so the tip fades out with its words still in it.
  const [shown, setShown] = useState<ReactNode>(label)
  const onOpenChange = (next: boolean): void => {
    // No tip while a format bar is up, while a drag is picking words, or from outside a popover that holds the stage
    // (its own controls keep theirs): one floating thing at a time.
    if (next && (!label || formatBarShown() || pickingWords() || (staged > 0 && !trigger.current?.closest('[data-takes-keys]')))) return
    place.onShow?.(next)
    if (!next || typeof label !== 'string') return (setShown(next ? label : shown), setOpen(next))
    const seen = (trigger.current?.innerText ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
    const said = label.toLowerCase()
    // Words already on show need no tip, unless they are cut off: then the tip gives them whole.
    const cut = (el: Element | null): boolean => !!el && [el, ...el.querySelectorAll('*')].some((one) => one.scrollWidth > one.clientWidth + 1 || one.scrollHeight > one.clientHeight + 2)
    if (seen && said === seen && !cut(trigger.current)) return (place.onShow?.(false), setOpen(false))
    // Nor a name shown in full inside a row that says more (a name beside its count), as title-tips.tsx does.
    const holder = [...(trigger.current?.querySelectorAll('*') ?? [])].find((one) => one.textContent?.replace(/\s+/g, ' ').trim().toLowerCase() === said)
    if (holder && !cut(holder)) return (place.onShow?.(false), setOpen(false))
    // Two spaces part a name from its keys, so what is left after them is only keys.
    setShown(seen && said.startsWith(`${seen}  `) ? label.slice(seen.length) : label)
    setOpen(true)
  }
  return (
    <Tooltip open={open && !!label} onOpenChange={onOpenChange}>
      <TooltipTrigger asChild {...handed} ref={both}>{children}</TooltipTrigger>
      <TooltipContent sideOffset={offset} side={side ?? place.side} {...(place.clearTop || place.inset || (open && underMenuBar()) ? { collisionPadding: { top: Math.max(place.clearTop ?? place.inset ?? 8, open ? underMenuBar() + 4 : 0), right: place.inset ?? 8, bottom: place.inset ?? 4, left: place.inset ?? 8 } } : {})}>{typeof shown === 'string' ? <TipText text={shown} /> : shown}</TooltipContent>
    </Tooltip>
  )
}

/**
 * A picture in a grid or a list, whole in the first frame it is drawn: decoded before the page it is on first paints,
 * the page waiting a moment at most (lib/decoded.ts `useDecoded`), never loaded lazily or faded in. A grid or a list
 * that comes in after its page holds itself for its pictures the same way inside a `ReadsIn`. `ahead` false: a picture
 * far down a long grid, loaded as it nears the screen, so a grid of thousands never decodes them all at once.
 */
export function Decoded({ src, ahead = true, alt = '', ...rest }: Omit<React.ComponentProps<'img'>, 'src' | 'loading'> & { src: string; ahead?: boolean }): React.JSX.Element {
  useDecoded(ahead ? src : null)
  return <img src={src} alt={alt} draggable={false} decoding="async" loading={ahead ? undefined : 'lazy'} {...rest} />
}
/** How many of a long grid's pictures are drawn whole in its first frame: more than a window shows at once. */
export const FIRST_PICTURES = 30

/**
 * A long list that draws only the rows in view, with TanStack Virtual. It
 * scrolls with whatever box holds it, from where it sits in that box, so it can
 * sit under cards or headings; the keyboard's row is scrolled to even before it
 * is drawn, so gg and G land.
 */
/** A list longer than this measures its new rows once laid out, not as they come in. */
const LAZY = 500

/**
 * Whether a row that changed height moves the scroll by as much: only a row
 * above the screen, judged by where it is on the page, not by where the list
 * was last read to start (its scroll margin, read after layout). A list low in
 * a note (its links), measured before its start was known, took its rows for
 * rows above the screen and pushed a note just put back at its place 20px on,
 * gliding. Measured before, only a row wholly above the screen and not while
 * scrolling up, as the virtualizer's own rule (one spanning the edge grows below it).
 */
function aboveScreen(item: VirtualItem, delta: number, list: Virtualizer<HTMLElement, Element>): boolean {
  const row = list.elementsCache.get(item.key)
  const pane = list.scrollElement
  if (!row?.isConnected || !pane) return false
  const edge = pane.getBoundingClientRect().top
  const at = row.getBoundingClientRect()
  return list.itemSizeCache.has(item.key) ? at.bottom - delta <= edge && list.scrollDirection !== 'backward' : at.top < edge
}

/**
 * Asked of a list on window's `haligtree:keep-row`, in a layout effect: the row holding `id` (a key `holds` knows) put
 * with its top at `top` on screen, its rows drawn there in the same frame, then `then` called. `taken` says a list did.
 */
export type KeepRow = { id: string; top: number; within: HTMLElement; then: () => void; taken: boolean }

/**
 * A list's scroller's size, as Tanstack's own watch tells it, less its first read: Tanstack reads the box's size the
 * moment the list takes its scroller up, in the very draw that put the rows in, and so has the window work out its
 * styles and layout there and then. The list starts from the size it was found at (`initialRect`) and the size watch,
 * which tells after each layout, keeps it true.
 */
const watchRect = (instance: Virtualizer<HTMLElement, Element>, cb: (rect: { width: number; height: number }) => void): (() => void) | undefined => {
  const element = instance.scrollElement
  if (!element) return undefined
  const watch = new ResizeObserver((entries) => {
    const box = entries[0]?.borderBoxSize?.[0]
    if (box) cb({ width: Math.round(box.inlineSize), height: Math.round(box.blockSize) })
    else cb({ width: element.offsetWidth, height: element.offsetHeight })
  })
  watch.observe(element, { box: 'border-box' })
  return () => watch.disconnect()
}

/**
 * One row of a long list, drawn again only as the list's owner is (its words, or `draw`, change): a scroll that brings a
 * row in, or a row measured, draws that row and no other. Every row on show was worked out again for each, 17 to 26 ms
 * of a frame through a fling of All tasks (23 Dec).
 */
const Drawn = memo(function Drawn({ draw, item, index }: { draw: (item: unknown, index: number) => ReactNode; item: unknown; index: number }): React.JSX.Element {
  return <>{draw(item, index)}</>
})

/** How far apart a VirtualList's rows stand, by its `rowClass`: what a run of picked rows fills between them. */
const ROW_GAPS: Record<string, string> = { 'pb-px': '1px', 'pb-0.5': '2px', 'pb-1': '4px' }
export function VirtualList<T>({ items, keyOf, holds, held, cursor, show, onShown, estimate = 48, sizeOf, className = '', rowClass = 'pb-0.5', children }: {
  items: T[]
  /** Whether a row holds this id, where a row is more than one (a line of tiles): its key is asked otherwise. */
  holds?: (item: T, id: string) => boolean
  /**
   * The row in hand while a list's row is carried: kept drawn at its own place however far the list scrolls under the
   * pointer, as the room it opens and the line through it are drawn by that row (carry.tsx `Carried`).
   */
  held?: string | null
  /** A row's height before it is measured, when rows differ (a group's line holds its rows): `estimate` otherwise. */
  sizeOf?: (item: T) => number
  keyOf: (item: T) => string
  /** Each row's own box: a sliver of room under it by default. */
  rowClass?: string
  /** The row the keyboard is on, scrolled into view when it moves. */
  cursor?: number
  /** The open one: its row brought into view once for each, however far down, then said. */
  show?: string
  onShown?: (id: string) => void
  estimate?: number
  className?: string
  children: (item: T, index: number) => ReactNode
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [scroller, setScroller] = useState<HTMLElement | null>(null)
  const [margin, setMargin] = useState(0)
  const seen = useRef<{ width: number; height: number; top: number } | null>(null)
  // Bumped to place the keyboard's row again, once where the list starts is read afresh.
  const [again, setAgain] = useState(0)
  // The page the list is on waits for its first rows (lib/reads-in.tsx), and so for what they wait on (their pictures):
  // drawn once the list is laid out, after the page had its first say, the rows came into a page already counted
  // ready, and each showed its square a few frames before its picture. Looked once is enough, scroller or none.
  const [looked, setLooked] = useState(false)
  useReading(!looked)
  // The nearest parent that scrolls. Looked for again until found: a list
  // that mounts while its page is still settling (a list emptied into the Bin
  // and brought back with Undo) can find none at first, and with no scroller
  // it would draw no rows at all.
  const findScroller = (now?: boolean): boolean => {
    // A box held still while all it shows fits is found too (scrollerOf): the rows drawn in it are what stop it fitting.
    const parent = box.current ? scrollerOf(box.current) : null
    // Its size and place read here, once the page is laid out, so the list starts from them (`initialRect`): read by the
    // list as it takes the scroller up, in the draw that put its rows in, the window worked out every style and its
    // layout there and then (63 ms, 3,232 elements, in a note opened from a drop: 19 Dec trace).
    if (parent) seen.current = { width: parent.offsetWidth, height: parent.offsetHeight, top: parent.scrollTop }
    const take = (): void => (parent && setScroller(parent), setLooked(true))
    if (now) flushSync(take)
    else take()
    return !!parent
  }
  // Looked for once the list is laid out, before that frame is painted, its first rows drawn in the same frame:
  // looked for as it mounted, every list in a pane opening worked out the half-built page's styles again (lib/after-layout.ts).
  useLayoutEffect(() => {
    let again = 0
    const off = box.current ? afterLayout(box.current, () => void (findScroller(true) || (again = window.setInterval(() => findScroller() && clearInterval(again), 100)))) : (setLooked(true), () => undefined)
    return () => (off(), clearInterval(again))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The list keeps its own place as rows above the screen change height (the
  // virtualizer moves the scroll by as much), so the browser's own anchoring
  // is off in its scroller: both at once, a group opened at the list's end
  // grew upward, its heading sliding away from the pointer, as the browser
  // held the row under it still.
  useLayoutEffect(() => {
    if (!scroller) return
    const was = scroller.style.overflowAnchor
    scroller.style.overflowAnchor = 'none'
    return () => void (scroller.style.overflowAnchor = was)
  }, [scroller])
  // Where the list starts in its scroller, read whenever what holds it changes
  // size (after layout, from the observer), never in the middle of a draw:
  // read on every draw, it laid out the whole page each time a list showed.
  useLayoutEffect(() => {
    // Its scroller gone (the note it was in closed under it): looked for again once the page is laid out, never in the
    // middle of the draw that took it away, where asking each box's style made the window work its layout out at once
    // (19 ms in a note opened from a drop, 19 Dec trace).
    if (!scroller?.isConnected) return box.current ? afterLayout(box.current, () => void findScroller()) : void findScroller()
    const list = box.current
    if (!list) return
    const read = (): void => {
      if (!list.isConnected || !scroller.isConnected) return
      setMargin(Math.round(list.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop))
    }
    const watch = new ResizeObserver(read)
    for (const one of [scroller, ...scroller.children]) watch.observe(one)
    if (list.parentElement) watch.observe(list.parentElement)
    return () => watch.disconnect()
  }, [scroller, items.length])
  // The first frame draws the rows on show; the ones kept ready past the fold come right after it, a few at a time. Drawn
  // with them, a third of a page's opening frame went on rows nobody could see yet (Tasks: 130 to 200 ms, 23 Dec).
  const firstDrawn = useAfterFirstPaint()
  const rows = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroller,
    // Taken up by its scroller where that scroller already is: the virtualizer otherwise scrolls it to where it
    // thought it was (the top, read before it had a scroller). A list low in a note (its links) found its scroller
    // after the note had gone to a picture, a heading or a search hit, and threw the note back to the top.
    enabled: !!scroller,
    initialOffset: () => seen.current?.top ?? scroller?.scrollTop ?? 0,
    initialRect: seen.current ?? undefined,
    // Its size told by the size watch alone, after each layout; never read at once as the list takes its scroller up.
    observeElementRect: watchRect,
    estimateSize: (index) => (sizeOf ? sizeOf(items[index]) : estimate),
    overscan: !firstDrawn ? 1 : items.length > LAZY ? 4 : 10,
    scrollMargin: margin,
    // Keeping what is on screen still as rows above it change height is done at once, never eased: in a scroller
    // that eases its own scrolls (a note's), the correction glided, and the page drifted under the reader.
    scrollToFn: (offset, options, list) => elementScroll(offset, options.adjustments ? { ...options, behavior: 'instant' } : options, list),
    getItemKey: (index) => keyOf(items[index]),
    // In a long list, a row newly drawn is measured by the observer once laid out, never read at once: read as each
    // row came in, the whole page was laid out there and then (unfolding a 2,500-note folder spent about 30 ms on it).
    // Short lists read at once still: carrying a row in one leans on its rows' heights from the first draw.
    measureElement: (row, seen, list) => {
      // Folding out or opening in (lib/room.ts `leaveRows`, `expectBack`): its whole height all through the motion. Read
      // on every frame of it, the list was drawn again on every frame, and the rows under it glided on a busy page.
      const folding = (row as HTMLElement).dataset[FOLDING]
      if (folding) return Number(folding)
      // One ticked off is the same: every tick drew Tasks again on each frame its row took to shut (the owner, 23 Dec:
      // "why is completing a task so stuttery").
      const whole = row.querySelector(SHUTTING) && list.itemSizeCache.get(list.options.getItemKey(list.indexFromElement(row)))
      if (whole) return whole
      const box = seen?.borderBoxSize?.[0]
      if (box) return Math.round(box.blockSize)
      if (!seen) {
        const index = list.indexFromElement(row)
        const known = list.itemSizeCache.get(list.options.getItemKey(index))
        if (known !== undefined) return known
        if (list.options.count > LAZY) return list.options.estimateSize(index)
      }
      return (row as HTMLElement).offsetHeight
    }
  })
  rows.shouldAdjustScrollPositionOnItemSizeChange = aboveScreen
  // The keyboard's row, drawn or not yet: left still if it shows, to the edge
  // for a step, centred for a jump. Asked again once the scroller is found, so
  // a list opened onto a row far down (a link, ⌘K) lands on it too. A frame
  // later, so where the list starts in its scroller is known by then.
  // Placed once per row: the same row at a new index (one above it ticked off or let go) is left where it stands.
  const placedRow = useRef<{ key: string | null; again: number }>({ key: null, again: -1 })
  // Rows of this list opening or folding (lib/row-folds.ts), till they are done: a glide to the keyboard's row follows
  // them, as a task's subtasks unfold above the line for a new one and push it down.
  const moving = useRef<Promise<void> | null>(null)
  useEffect(() => {
    const at = box.current
    if (!at) return
    const onMoving = (event: Event): void => {
      const done = (event as CustomEvent<Promise<void>>).detail
      moving.current = done
      void done.then(() => void (moving.current === done && (moving.current = null)))
    }
    at.addEventListener(ROWS_MOVING, onMoving)
    return () => at.removeEventListener(ROWS_MOVING, onMoving)
  }, [scroller])
  useEffect(() => {
    if (!scroller || cursor === undefined || cursor < 0 || cursor >= items.length) return
    const key = keyOf(items[cursor])
    if (placedRow.current.key === key && placedRow.current.again === again) return
    let following = 0
    const frame = requestAnimationFrame(() => {
      const row = rows.measurementsCache[cursor]
      if (!row || !scroller.isConnected || !box.current) return
      placedRow.current = { key, again }
      // A page being put back where it was (Back, another tab: panes.tsx) is already where you left it.
      if (scroller.closest('[data-placing]')) return
      // A row that is a list of its own (a group's): that list places the keyboard's row inside it.
      if (box.current.querySelector(`:scope > div > [data-index="${cursor}"] [data-vlist]`)) return
      // Where the list starts, read now: a list under others that just grew (an island opened above it) has moved
      // since it was last read, and the row would be placed by the old start. Read again, then placed.
      const start = Math.round(box.current.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
      if (Math.abs(start - margin) > 1) return void (setMargin(start), setAgain((n) => n + 1))
      // Under a band held at the scroller's top (its scroll-padding, a tag's head), a row is not in view: one stepped
      // to above it stops just under the band.
      const pad = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0
      // Nor is it in view under what floats over the scroller's foot (shownHeight: the Today/Upcoming switch, "New") or
      // under its fade (.mf-fade-end's scroll-padding-bottom): a line opened there was left blurred under the switch.
      const foot = Math.max(parseFloat(getComputedStyle(scroller).scrollPaddingBottom) || 0, scroller.clientHeight - shownHeight(scroller))
      const place = rowPlace(row.start, row.end, { top: scroller.scrollTop + pad, bottom: scroller.scrollTop + scroller.clientHeight - foot })
      // A step to a row just past the edge (J, a line opened under a task: a subtask's or a new task's) glides there
      // (followTo), never jumps; a row far off is there at once, centred, as the list's first frame.
      if (place === 'still') return
      if (pad && row.start < scroller.scrollTop + pad) return void (place === 'edge' ? followTo(scroller, row.start - pad) : rows.scrollToIndex(cursor, { align: 'center' }))
      // The edge it comes in at, kept while it glides: asked afresh, a row already in view gives no edge, and the glide stopped.
      const way = row.start < scroller.scrollTop ? 'start' : 'end'
      const edgeOf = (): number | undefined => {
        const at = rows.getOffsetForIndex(cursor, way)?.[0]
        return at === undefined || way === 'start' ? at : Math.min(at + foot, scroller.scrollHeight - scroller.clientHeight)
      }
      const edge = edgeOf()
      if (edge === undefined) return
      // Within a screen of the edge, a row is near however many rows lie between (a task's subtasks unfolding above the
      // line for a new one, near the list's foot): it glides in too. Only one further off is centred, there at once.
      if (place === 'centre' && Math.abs(edge - scroller.scrollTop) > scroller.clientHeight) return rows.scrollToIndex(cursor, { align: 'center' })
      let aimed = edge
      followTo(scroller, edge)
      // While rows round it open or fold, it moves: the glide is aimed again at where it now is, each frame till they are done.
      const follow = (): void => {
        const now = edgeOf()
        if (now !== undefined && Math.abs(now - aimed) > 1) (aimed = now, followTo(scroller, now))
        following = moving.current ? requestAnimationFrame(follow) : 0
      }
      if (moving.current) following = requestAnimationFrame(follow)
    })
    return () => (cancelAnimationFrame(frame), cancelAnimationFrame(following))
  }, [cursor, scroller, again]) // eslint-disable-line react-hooks/exhaustive-deps
  // The open one's row (`show`), far down and not drawn yet: centred once, as soon as the list has its scroller, its rows
  // and its true start in it. Asked by an event as the list was first drawn, before it had a scroller, the ask was lost and
  // never made again: "Mona Lisa" opened at 64 of 100 with the list at its top (the owner, 16 Dec: "how many times do i
  // have to complain"). A row drawn already is nudged in (showRow).
  const showing = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!scroller || show === undefined || showing.current === show) return
    const at = items.findIndex((one) => keyOf(one) === show || !!holds?.(one, show))
    if (at < 0) return
    const frame = requestAnimationFrame(() => {
      if (!scroller.isConnected || !box.current) return
      const start = Math.round(box.current.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop)
      if (Math.abs(start - margin) > 1) return setMargin(start)
      showing.current = show
      onShown?.(show)
      if (scroller.closest('[data-placing]')) return
      if (rows.getVirtualItems().some((one) => one.index === at)) showRow(box.current.querySelector(`:scope > div > [data-index="${at}"]`))
      else rows.scrollToIndex(at, { align: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [show, scroller, items, margin]) // eslint-disable-line react-hooks/exhaustive-deps
  // “Show in list” (lib/show-in-list.ts): the row asked for scrolled to its place, drawn or not yet.
  const now = useRef({ items, keyOf, holds, show })
  now.current = { items, keyOf, holds, show }
  // Back into the open note's words (a click, or a key that takes you there): its row glides into view in the list beside
  // it, wherever the list was scrolled, so where the note is never needs looking for (the owner, 17 Dec: "every time i
  // focus on a note, it reveals itself on the list. so i alwas know where a note is when working on it").
  useEffect(() => {
    if (!scroller) return
    const back = (event: FocusEvent): void => {
      const into = event.target instanceof HTMLElement ? event.target : null
      if (!into?.closest('.tiptap') || scroller.contains(into) || into.closest('[data-pane]') !== scroller.closest('[data-pane]')) return
      const { items, keyOf, holds, show } = now.current
      const at = show === undefined ? -1 : items.findIndex((one) => keyOf(one) === show || !!holds?.(one, show))
      const row = at < 0 ? undefined : rows.getVirtualItems().find((one) => one.index === at)
      if (at < 0 || (row && row.start >= scroller.scrollTop && row.end <= scroller.scrollTop + scroller.clientHeight)) return
      const centre = rows.getOffsetForIndex(at, 'center')?.[0]
      if (centre !== undefined) followTo(scroller, centre)
    }
    document.addEventListener('focusin', back)
    return () => document.removeEventListener('focusin', back)
  }, [scroller]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!scroller) return
    const show = (event: Event): void => {
      const id = (event as CustomEvent<string>).detail
      const { items, keyOf, holds } = now.current
      const at = items.findIndex((one) => keyOf(one) === id || !!holds?.(one, id))
      if (at >= 0 && box.current?.isConnected) rows.scrollToIndex(at, { align: 'center' })
    }
    window.addEventListener('haligtree:show-row', show)
    return () => window.removeEventListener('haligtree:show-row', show)
  }, [scroller]) // eslint-disable-line react-hooks/exhaustive-deps
  // A grid pinched onto a new count (grid-pinch.ts `KeepRow`): the row holding the picture under the fingers put where
  // that picture was seen, and the rows round it drawn there, before the frame is painted. Moved by the scroll alone,
  // the list drew the rows of where it had been for a frame, and the picture sat a row or a screen away from the fingers.
  const [kept, setKept] = useState(0)
  const afterKept = useRef<(() => void) | null>(null)
  useEffect(() => {
    if (!scroller) return
    const keep = (event: Event): void => {
      const ask = (event as CustomEvent<KeepRow>).detail
      const list = box.current
      if (ask.taken || !list?.isConnected || !ask.within.contains(list)) return
      const { items, keyOf, holds } = now.current
      const at = items.findIndex((one) => keyOf(one) === ask.id || !!holds?.(one, ask.id))
      const row = at >= 0 ? rows.measurementsCache[at] : undefined
      if (!row) return
      ask.taken = true
      scroller.scrollTop = row.start - (ask.top - scroller.getBoundingClientRect().top - scroller.clientTop)
      rows.scrollOffset = scroller.scrollTop
      afterKept.current = ask.then
      setKept((n) => n + 1)
    }
    window.addEventListener('haligtree:keep-row', keep)
    return () => window.removeEventListener('haligtree:keep-row', keep)
  }, [scroller]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const then = afterKept.current
    afterKept.current = null
    then?.()
  }, [kept])
  const drawn = rows.getVirtualItems()
  // Out of the rows drawn, the row in hand stands on its own at its place, so the list's flow under it never moves. Not
  // named, it is the one a list round it carries (carry.tsx): a row carried as itself stays drawn under the pointer
  // however far the list scrolls under it.
  const hand = useContext(InHand)
  const holding = held ?? hand
  const heldAt = holding ? items.findIndex((one) => keyOf(one) === holding || !!holds?.(one, holding)) : -1
  const away = heldAt >= 0 && !drawn.some((one) => one.index === heldAt) ? rows.measurementsCache[heldAt] : undefined
  return (
    // As tall as the rows drawn and the room kept for those above and below them, never a height of its own: a height
    // set from the measure was a frame or two behind a group folding inside it, so the list stayed long while the group
    // shut, and at the list's end the rows under it rose and then dropped back as the scroll caught up.
    <div ref={box} data-vlist="" className={`relative ${className}`}
      // The gap its rows stand apart by, for a run of picked rows to fill (main.css `.mf-picked`).
      style={{ paddingBottom: Math.max(0, rows.getTotalSize() - (drawn.length ? drawn[drawn.length - 1].end - margin : 0)), '--pick-join': ROW_GAPS[rowClass] ?? '0px' } as React.CSSProperties}>
      {/* The rows on show stand one under the other, in the page's own flow from where the first one starts: a row that
          changes height (a group folding, or taking in a dropped row) moves the ones under it in the same frame, never
          drawn over them while the measure catches up. */}
      <div style={{ paddingTop: (drawn[0]?.start ?? margin) - margin }}>
        {drawn.map(({ index, key }) => (
          // A sliver of room under each row, so two lit rows (the open one and the
          // cursor) never touch. Padding, not margin: the measure counts padding.
          // Its own block (flow-root): a row's margins stay inside the box that is measured. A heading's top margin let
          // through it was kept as a gap above the list while the heading was drawn and dropped once it scrolled out of
          // the rows drawn, so a list thrown down jumped 25px under the reader, and back on the way up (6 Dec).
          <div key={key} data-index={index} ref={rows.measureElement} className={`flow-root w-full ${rowClass}`}>
            <Drawn draw={children as (item: unknown, index: number) => ReactNode} item={items[index]} index={index} />
          </div>
        ))}
      </div>
      {away && (
        <div key={away.key} data-index={away.index} className={`absolute inset-x-0 ${rowClass}`} style={{ top: away.start - margin }}>
          {children(items[away.index], away.index)}
        </div>
      )}
    </div>
  )
}

/** How many waves the speaker shows at a level: none at 0, then one, two or three as it gets louder. */
const wavesAt = (on: boolean, level: number): 0 | 1 | 2 | 3 => (!on || level <= 0 ? 0 : level <= 0.34 ? 1 : level <= 0.67 ? 2 : 3)

const WAVES = ['M15.5 10a2.8 2.8 0 0 1 0 4', 'M18 7.6a6.2 6.2 0 0 1 0 8.8', 'M20.5 5.2a9.6 9.6 0 0 1 0 13.6']

/** A speaker that shows the level it plays at: its waves draw in and out as it changes, a cross when it is silent. */
function Speaker({ waves }: { waves: 0 | 1 | 2 | 3 }): React.JSX.Element {
  const calm = still()
  const line = { duration: calm ? 0 : 0.16, ease: EASE }
  return (
    <svg data-waves={waves} viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
      {WAVES.map((d, i) => (
        <motion.path key={d} d={d} initial={false} animate={{ pathLength: i < waves ? 1 : 0, opacity: i < waves ? 1 : 0 }} transition={{ ...line, delay: calm ? 0 : i * 0.03 }} />
      ))}
      <motion.g initial={false} animate={{ opacity: waves ? 0 : 1 }} transition={line}>
        <path d="M22 9l-6 6" />
        <path d="M16 9l6 6" />
      </motion.g>
    </svg>
  )
}

/** How long a press is held before it opens the volume: long enough that a quick click never does. */
const HOLD_MS = 350

/**
 * Sounds on or off in one click, from the top of either window. Held, it opens
 * the volume from the button: keep holding and slide to set it (right or up is
 * louder), or let go and use the slider. Each step ticks at its new level, the
 * way a Mac's volume keys do, and the speaker shows it in waves.
 */
export function SoundToggle({ className = '' }: { className?: string }): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Awaited<ReturnType<typeof haligtree.settings>> | null)
  const [open, setOpen] = useState(false)
  const [holding, setHolding] = useState(false)
  // The level as you move it, ahead of the save coming back, so nothing flicks to the old one.
  const [live, setLive] = useState<number | null>(null)
  const press = useRef<{ x: number; y: number; from: number; timer: ReturnType<typeof setTimeout>; opened: boolean; moved: boolean } | null>(null)
  // A press that opened the volume is not a click as well.
  const swallow = useRef(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const tick = useRef({ at: -Infinity, timer: undefined as ReturnType<typeof setTimeout> | undefined })
  useEffect(() => () => {
    clearTimeout(saveTimer.current)
    clearTimeout(closeTimer.current)
    clearTimeout(tick.current.timer)
    if (press.current) clearTimeout(press.current.timer)
  }, [])
  const stored = settings?.volume ?? 1
  useEffect(() => void (live !== null && Math.abs(live - stored) < 0.001 && setLive(null)), [stored, live])
  if (!settings) return null
  const on = settings.sounds
  const level = live ?? stored
  const waves = wavesAt(on, level)

  const set = (raw: number): void => {
    const next = Math.round(Math.max(0, Math.min(1, raw)) * 100) / 100
    if (next === level && (on || next === 0)) return
    setLive(next)
    setVolume(next)
    // Turned up from silence: sounds come back on, as a Mac's volume key unmutes it.
    const wake = !on && next > 0
    if (wake) soundOn(true)
    // A soft tick at the new level, at most one every 90ms (and a last one where it stops), the way a Mac's volume
    // keys sound. Out of the event, so a run of arrow keys ticks on each press, not only the first.
    clearTimeout(tick.current.timer)
    const wait = Math.max(0, 90 - (performance.now() - tick.current.at))
    tick.current.timer = setTimeout(() => ((tick.current.at = performance.now()), chime('tap')), wait)
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => void haligtree.setSettings(wake ? { volume: next, sounds: true } : { volume: next }), 120)
  }

  const up = (): void => {
    const was = press.current
    if (!was) return
    clearTimeout(was.timer)
    press.current = null
    setHolding(false)
    // Slid straight from the hold: let go and it is set, and closes a moment later.
    if (was.opened && was.moved) closeTimer.current = setTimeout(() => setOpen(false), 700)
  }
  const tip = on ? 'Sounds on: click for quiet, hold for volume' : 'Sounds off: click to hear them, hold for volume'
  const calm = still()
  return (
    <Popover open={open} onOpenChange={(next) => (clearTimeout(closeTimer.current), setOpen(next))}>
      <Tip label={tip}>
        <PopoverAnchor asChild>
          <button
            type="button"
            data-sound-toggle
            // Never where the focus lands: opening the window is for typing.
            tabIndex={-1}
            aria-label={on ? 'Turn sounds off' : 'Turn sounds on'}
            style={{ WebkitAppRegion: 'no-drag', touchAction: 'none' } as React.CSSProperties}
            onPointerDown={(event) => {
              if (event.button !== 0) return
              swallow.current = false
              event.currentTarget.setPointerCapture(event.pointerId)
              setHolding(true)
              const timer = setTimeout(() => {
                if (!press.current) return
                press.current.opened = true
                swallow.current = true
                clearTimeout(closeTimer.current)
                setHolding(false)
                setOpen(true)
              }, HOLD_MS)
              press.current = { x: event.clientX, y: event.clientY, from: level, timer, opened: false, moved: false }
            }}
            onPointerMove={(event) => {
              const was = press.current
              if (!was?.opened) return
              // Right or up is louder; about 160px from silent to full.
              const by = (event.clientX - was.x - (event.clientY - was.y)) / 160
              if (!was.moved && Math.abs(by) < 0.02) return
              was.moved = true
              set(was.from + by)
            }}
            onPointerUp={up}
            onPointerCancel={up}
            onLostPointerCapture={up}
            onClick={() => {
              if (swallow.current) return void (swallow.current = false)
              // Set first, so the sound of turning it on is heard.
              soundOn(!on)
              chime(!on ? 'on' : 'off')
              void haligtree.setSettings({ sounds: !on })
            }}
            className={cn('relative', className)}
          >
            {/* The hold building: a ring draws itself round the button, and the volume opens as it closes. */}
            <svg aria-hidden data-hold-ring={holding || undefined} className="pointer-events-none absolute inset-0 size-full! overflow-visible text-foreground/70">
              <rect x="0.75" y="0.75" rx="6" fill="none" stroke="currentColor" strokeWidth="1.5" pathLength={1} strokeDasharray="1 1"
                style={calm
                  ? { width: 'calc(100% - 1.5px)', height: 'calc(100% - 1.5px)', strokeDashoffset: 0, opacity: holding ? 1 : 0, transition: `opacity ${holding ? HOLD_MS : 120}ms ease-in-out` }
                  : { width: 'calc(100% - 1.5px)', height: 'calc(100% - 1.5px)', strokeDashoffset: holding ? 0 : 1, opacity: holding ? 1 : 0, transition: holding ? `stroke-dashoffset ${HOLD_MS}ms cubic-bezier(0.42, 0, 0.58, 1), opacity 80ms ease-in-out` : 'stroke-dashoffset 0ms 140ms, opacity 140ms ease-in-out' }} />
            </svg>
            <Speaker waves={waves} />
          </button>
        </PopoverAnchor>
      </Tip>
      {/* One slider: the islanded popovers' heading and frame (display.tsx), the level said beside the heading as the
          Calendar's Reminder says its own. */}
      <PopoverContent align="end" sideOffset={6} data-volume-control className={cn('w-56 gap-0 p-2 text-control', POP_ISLANDS, calm && 'data-[state=open]:zoom-in-100 data-[state=closed]:zoom-out-100')}
        // The slider takes the keys at once, for the arrows.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true })
        }}
        // The button itself is no outside click: a click on it still turns sounds on or off, with the volume kept open.
        onInteractOutside={(event) => void ((event.target as HTMLElement | null)?.closest?.('[data-sound-toggle]') && event.preventDefault())}
      >
        <Island compact title="Volume" actions={<span data-volume-level className="text-control font-medium text-foreground tabular-nums">{!on ? 'Off' : level <= 0 ? 'Silent' : `${Math.round(level * 100)}%`}</span>}>
        <div className="px-3 py-3">
        <Slider aria-label="Volume" min={0} max={1} step={0.05} value={[level]}
          onValueChange={([raw]) => {
            clearTimeout(closeTimer.current)
            const next = byKeys() ? Math.round(raw / 0.05) * 0.05 : raw
            // A light trackpad tap at each 5%; silent and full, firmly.
            const notch = Math.round(next / 0.05)
            if (notch !== Math.round(level / 0.05)) stepTap(notch, 0, 20)
            set(next)
          }} />
        </div>
        </Island>
      </PopoverContent>
    </Popover>
  )
}

/** Whether each rolling text is on screen, told by one watcher that never makes the page lay itself out. */
const inView = new WeakMap<Element, boolean>()
let viewWatch: IntersectionObserver | null = null
const watchView = (el: Element): (() => void) => {
  viewWatch ??= new IntersectionObserver((seen) => seen.forEach((one) => inView.set(one.target, one.isIntersecting)))
  viewWatch.observe(el)
  return () => viewWatch?.unobserve(el)
}

/**
 * Text that rolls into place when it changes: a count that goes up rolls up,
 * one that goes down rolls down, and only the digits that moved turn over,
 * each in a column of its old and new face sliding by its own line height.
 * Words cross-fade with a short slide. All of it is CSS on transform and
 * opacity: nothing is measured, so a roll never lays out the page (the
 * library it replaced read every letter's width, 17 to 50ms a roll). Digits
 * are all one width, so a count never nudges what sits beside it.
 * Still when motion is off, in its first second, off screen or in a hidden
 * window: then it simply takes its new value. A change in the middle of a
 * roll starts a fresh one from the value it was heading for.
 */
export function Rolling({ text, className = '', by = 'character', eager = false, up: said, quiet = false, arrives, ...rest }: {
  text: string | number
  className?: string
  by?: 'character' | 'word'
  /** This change simply takes its value (a name you typed: only one the app gave rolls in, `AppNamed`). */
  quiet?: boolean
  'data-app-named'?: string
  /** Rolls from its first change, for a number shown only while you drag it. */
  eager?: boolean
  /** Which way it rolls, for words that count up or down (a time dragged earlier rolls down). */
  up?: boolean
  /** A number that comes in with the thing it is printed on (a ticket's): it rolls in from nothing once that is on show, `after` so many ms. Its room is kept while it waits, so nothing round it moves. */
  arrives?: { on: boolean; after: number }
}): React.JSX.Element {
  // A number arriving with its page is not a change you saw: in its first
  // second it simply takes its value (lib/motion.ts, rule 3).
  // Counted from when its page is on show, not from when it was made: a page held back for its reads (under load,
  // until its safety net shows it) put a number on show a second after it was made, and it rolled in as if changed
  // (no-flash: a rolling "2" became a plain "2" at 2.4 s).
  const seen = useSeen()
  const [born, setBorn] = useState(() => (seen ? performance.now() : Infinity))
  if (seen && born === Infinity) setBorn(performance.now())
  const el = useRef<HTMLSpanElement>(null)
  const words = typeof text === 'number' ? num(text) : text
  const [roll, setRoll] = useState<{ now: string; was: string | null; up: boolean; n: number; last: string | number }>(() => ({ now: words, was: arrives && !still() ? '' : null, up: true, n: 0, last: text }))
  if (roll.now !== words) {
    const span = el.current
    // Nothing shown before is an arrival, not a change: it simply takes its value.
    const calm = quiet || still() || !roll.now.trim() || (!eager && !(performance.now() - born >= 1000)) || document.hidden || !span || !inView.get(span)
    const up = said ?? (typeof text === 'number' && typeof roll.last === 'number' ? text >= roll.last : true)
    setRoll({ now: words, was: calm ? null : roll.now, up, n: roll.n + 1, last: text })
  }
  useEffect(() => watchView(el.current!), [])
  const { now, was, up, n } = roll
  // The roll is over once the last cell to move has settled: its old faces go.
  const settled = (event: React.AnimationEvent): void => {
    if ((event.target as HTMLElement).hasAttribute('data-roll-last')) setRoll((at) => (at.n === n ? { ...at, was: null } : at))
  }
  return (
    <span role="img" ref={el} data-roll="" {...rest} data-rolling={was === null ? undefined : ''} data-waits={was === '' && arrives && !arrives.on ? '' : undefined} className={cn('mf-roll', className)} style={arrives && ({ '--mf-roll-after': `${arrives.after}ms` } as React.CSSProperties)} aria-label={now} onAnimationEnd={was === null ? undefined : settled}>
      {was === null ? now : by === 'word' ? wordCells(was, now, up, n) : charCells(was, now, up, n)}
    </span>
  )
}

/** The words of what is drawn, as text. */
const wordsOf = (node: ReactNode): string =>
  Array.isArray(node) ? node.map(wordsOf).join('') : isValidElement<{ children?: ReactNode; text?: ReactNode }>(node) ? wordsOf(node.props.children ?? node.props.text) : node === null || node === undefined || typeof node === 'boolean' ? '' : String(node)
/**
 * What a chart says as you point at it, change its tab or its span: a value, a name, an axis. The old one fades out where
 * it stands while the new one fades in over it, both there for a moment (the owner, 23 Dec: "why are the axes poping in
 * instead of faiding in, you make the same mistae with your other graphs"). The one part every chart's changing words
 * wear. It is another thing once its words are others, or once `by` is. At once with Motion off or
 * Reduce motion; a change in the middle of a fade starts from how far that one had come.
 */
export function Fades({ by, children, className }: { by?: string | number; children: ReactNode; className?: string }): React.JSX.Element {
  const key = by ?? wordsOf(children)
  const el = useRef<HTMLSpanElement>(null)
  // What stands there now, as last drawn: it is what fades out.
  const last = useRef(children)
  const [at, setAt] = useState<{ key: string | number; was: ReactNode; from: number; n: number }>({ key, was: null, from: 1, n: 0 })
  if (at.key !== key) {
    const shown = el.current
    setAt({ key, was: still() || !shown ? null : last.current, from: shown ? Number(getComputedStyle(shown).opacity) : 1, n: at.n + 1 })
  }
  useLayoutEffect(() => void (last.current = children))
  return (
    <span data-fades={at.was === null ? '' : 'on'} className={cn('mf-fades', className)}>
      <span key={at.n} ref={el} className={at.was === null ? undefined : 'mf-fades-now'}>{children}</span>
      {at.was !== null && <span key={`was-${at.n}`} aria-hidden inert data-fades-was className="mf-fades-was" style={{ '--from': at.from } as React.CSSProperties} onAnimationEnd={(event) => event.target === event.currentTarget && setAt((one) => (one.n === at.n ? { ...one, was: null } : one))}>{at.was}</span>}
    </span>
  )
}

/** Names the app gave, by what it renamed (a note, a task, a group): the name, so only that change rolls in. */
const appNames = new Map<string, string>()
/** Said just before the app renames something, so its name rolls in over the old one wherever it is shown. */
export const namedByApp = (id: string, name: string): void => {
  appNames.delete(id)
  appNames.set(id, name)
  if (appNames.size > 500) appNames.delete(appNames.keys().next().value!)
}

/**
 * A name in a list: one the app changed (a group named by Apple Intelligence, a recording named by what was said, a
 * long name made short) rolls in word by word over the old one; one you changed simply changes. Still with Motion off
 * or Reduce motion (`Rolling`); the row around it never moves.
 */
export const AppNamed = ({ id, text }: { id: string; text: string }): React.JSX.Element => (
  <Rolling text={text} by="word" quiet={appNames.get(id) !== text} data-app-named={id} />
)

/** A count's characters line up from the right (12 to 9 turns the last digit), other text's from the left. */
const numeric = (text: string): boolean => /^[\d\s.,:%+−-]*$/.test(text)

/** Each changed character in a clipped cell, its column sliding the new face in as the old one leaves. */
function charCells(was: string, now: string, up: boolean, n: number): React.ReactNode[] {
  const [a, b] = [Array.from(was), Array.from(now)]
  const right = numeric(was) && numeric(now)
  const pad = b.length - a.length
  const old = (i: number): string => (right ? a[i - pad] : a[i]) ?? ''
  const moving = b.map((one, i) => one !== old(i))
  // The digits turn from the right for a count, from the left for words; the last to start ends the roll.
  const order = moving.map((on, i) => (on ? (right ? b.length - 1 - i : i) : -1))
  const final = Math.max(...order)
  let k = 0
  const steps = new Map([...order.entries()].filter(([, at]) => at >= 0).sort((x, y) => x[1] - y[1]).map(([i]) => [i, k++]))
  return b.map((one, i) => {
    if (!moving[i]) return <span key={right ? i - b.length : i} aria-hidden>{one}</span>
    return (
      <span key={`${n}:${i}`} aria-hidden className="mf-roll-cell">
        <span className="mf-roll-col" data-up={up || undefined} data-roll-last={order[i] === final || undefined} style={{ animationDelay: `calc(var(--mf-roll-after, 0ms) + ${steps.get(i)! * 35}ms)` }}>
          {one}
          <span className="mf-roll-old">{old(i)}</span>
        </span>
      </span>
    )
  })
}

/** Each changed word fades and slides in over the old one fading out the other way. */
function wordCells(was: string, now: string, up: boolean, n: number): React.ReactNode[] {
  const split = (text: string): string[] => text.split(/(\s+)/)
  const [a, b] = [split(was), split(now)]
  const moving = b.map((one, i) => one !== a[i] && /\S/.test(one))
  const final = moving.lastIndexOf(true)
  let k = 0
  return b.map((one, i) => {
    if (!moving[i]) return <span key={i} aria-hidden>{one}</span>
    const delay = { animationDelay: `${k++ * 22}ms` }
    return (
      <span key={`${n}:${i}`} aria-hidden className="mf-roll-word" data-up={up || undefined}>
        <span className="mf-roll-in" data-roll-last={i === final || undefined} style={delay}>{one}</span>
        {a[i] && /\S/.test(a[i]) && <span className="mf-roll-out" style={delay}>{a[i]}</span>}
      </span>
    )
  })
}

/**
 * A count in a badge, a pill or a tight row, one rule app-wide (the Mac's):
 * whole up to 9,999, then "12k" or "1.4M" with the whole number in its tip.
 * Its digits are all one width, so a count that changes never nudges what
 * sits beside it. `tip={false}` where a tip around it already says the number.
 */
export function Count({ n, className = '', tip = true }: { n: number; className?: string; tip?: boolean }): React.JSX.Element {
  const said = brief(n)
  const shown = <span data-count={n} className={`whitespace-nowrap tabular-nums ${className}`}><Rolling text={said} /></span>
  return tip && said !== num(n) ? <Tip label={num(n)}>{shown}</Tip> : shown
}

/**
 * The open note's first line once it has scrolled out of sight, for the main
 * window's top bar to show faintly: the box keeps its own.
 */
let topTitle: string | null = null
const topTitleListeners = new Set<(title: string | null) => void>()
export function showTopTitle(title: string | null): void {
  topTitle = title
  for (const listen of topTitleListeners) listen(title)
}
export function useTopTitle(): string | null {
  const [title, setTitle] = useState(topTitle)
  useEffect(() => {
    topTitleListeners.add(setTitle)
    return () => void topTitleListeners.delete(setTitle)
  }, [])
  return title
}
/**
 * What the bar names an open page by: `nameOf` its first line while that is out of sight, and null while it stands on
 * the page. Hand what it returns to the page's editor (`onTitleOut`). Said as the line goes and comes back, and again
 * whenever the name itself changes meanwhile: a title given, its board shown, the page made private, which went on being
 * named in the bar until it was scrolled (24 Dec). Kept for its own pane, so a page behind never names the front one's.
 */
export function useBarName(id: string | undefined, nameOf: (line: string | null) => string | null, tell?: (name: string | null) => void): (line: string | null) => void {
  const pane = usePane()
  const say = tell ?? ((name: string | null): void => void (keepTitle(pane, name) && showTopTitle(name)))
  const out = useRef<{ id?: string; line: string | null }>({ id, line: null })
  // Another page: its own first line has not been read yet, and the last one's says nothing of it.
  if (out.current.id !== id) out.current = { id, line: null }
  const name = nameOf(out.current.line)
  useEffect(() => say(name), [id, name]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => say(null), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (line) => {
    out.current.line = line
    say(nameOf(line))
  }
}

/**
 * A section's head, the one style for a page's parts (Home, the Feed, Review's end, What Haligtree can do, the Journal's
 * Week and Month): a small letterspaced chip with the section's number in an ink dot, then the heading in the book's
 * italic serif, as Dia's tours set theirs. The chip's word names the kind of part, never the heading again. The number comes from the page (a CSS counter on `.mf-sections`), so a part left out never leaves a gap;
 * `n` sets it outright. `onAll` puts Show all at its end; `extra` sits after that.
 */
export function SectionHead({ chip, n, numbered = true, title, size = 'md', onAll, extra, className = '', ...rest }: {
  chip?: ReactNode
  n?: number
  /** A part alone on its page has no number: the chip's word only. */
  numbered?: boolean
  title: ReactNode
  size?: 'sm' | 'md' | 'lg'
  onAll?: () => void
  extra?: ReactNode
  className?: string
} & Omit<React.HTMLAttributes<HTMLDivElement>, 'title'>): React.JSX.Element {
  const big = { sm: 'text-[1.125rem]', md: 'text-[1.375rem]', lg: 'text-[clamp(1.75rem,4.5cqi,2.375rem)]' }[size]
  return (
    <div data-section-head {...rest} className={`flex min-w-0 flex-col items-start gap-1.5 ${className}`}>
      {chip !== undefined && (
        <span data-section-chip className={`inline-flex h-6 max-w-full items-center gap-1.5 rounded-full bg-foreground/[0.055] pr-2.5 ${numbered ? 'pl-1' : 'pl-2.5'} text-[0.6875rem] leading-none font-medium tracking-[0.14em] whitespace-nowrap uppercase text-(--mf-muted-strong)`}>
          {numbered && <span aria-hidden data-n={n} className="mf-section-n grid h-4 min-w-4 shrink-0 place-items-center rounded-full bg-foreground px-[0.1765rem] text-[0.625rem] tracking-normal text-background italic" style={{ fontFamily: 'var(--mf-display)' }} />}
          <span className="truncate">{chip}</span>
        </span>
      )}
      <div className="flex w-full min-w-0 items-baseline gap-3">
        <h2 className={`min-w-0 flex-1 leading-tight font-normal tracking-[-0.005em] text-balance text-foreground italic ${big}`} style={{ fontFamily: 'var(--mf-display)' }}>{title}</h2>
        {onAll && (
          <button type="button" onClick={() => (chime('tap'), onAll())}
            className="-mr-2 inline-flex h-6 shrink-0 cursor-pointer items-center rounded-md px-2 text-meta font-medium text-muted-foreground transition-colors duration-80 hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
            Show all
          </button>
        )}
        {extra}
      </div>
    </div>
  )
}

/**
 * Things that belong together, in one rounded island under an optional
 * heading, rows divided by hairlines: the macOS settings look, used for
 * every grouped panel so they all read the same.
 */
/** Inside a note's details sidebar, every island folds by its heading. */
const FoldIslands = createContext(false)
/** Open at first, of the details sidebar's groups: what can be done with a note, where it sits and what it is. The rest wait folded. */
const OPEN_AT_FIRST = new Set(['Status', 'Family', 'Links', 'Details', 'In the margin', 'Words to use'])

export function Island({ title, actions, children, className, compact, name, group, filled }: {
  title?: ReactNode
  /**
   * In a note's details sidebar: whether it holds something written or set.
   * Given, it starts open when it does and folded when it is empty, unless
   * the person has opened or folded it themselves, which is remembered and wins.
   */
  filled?: boolean
  /** Named in the page's contents (page-contents.tsx), by this name. */
  group?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
  /**
   * For a narrow column beside an open note: tighter spacing, a smaller
   * heading, each child a square row (fields lose their own box), and the
   * island gone while nothing in it is shown.
   */
  compact?: boolean
  /** What its fold is remembered by, where the title is more than words. */
  name?: string
}): React.JSX.Element {
  const folds = useContext(FoldIslands) && compact && !!title
  const key = name ?? (typeof title === 'string' ? title : '')
  if (folds && key) return <FoldingIsland title={title} name={key} filled={filled} actions={actions} className={className}>{children}</FoldingIsland>
  return (
    <section data-group={group} className={cn(compact ? 'mt-3 first:mt-0 has-[>div:last-child:empty]:hidden' : 'mt-6 first:mt-0', className)}>
      {(title || actions) && (
        <div className={cn('flex items-center gap-2 px-1', compact ? 'mb-1' : 'mb-2')}>
          {title && <h2 className={cn('font-semibold text-foreground', compact ? 'text-meta' : 'text-body')}>{title}</h2>}
          {actions && <div className="ml-auto flex items-center gap-1">{actions}</div>}
        </div>
      )}
      <div className={cn(ISLAND, compact ? ISLAND_COMPACT : 'rounded-xl')}>{children}</div>
    </section>
  )
}
/**
 * A box whose height glides to what it holds whenever that changes (rows read in late, a "Show more", a search that
 * finds fewer), so what is under it never jumps; at once the first time, and with Motion off or Reduce motion. At once
 * too when its width changed (the window split or dragged wider): its words wrap anew in that same frame, and a height
 * still on its way left them lying over what stands under it (Home's Today over "9 days to…"). Read from the size
 * watch, never on a render. Its own class draws the box; `inner` lays out what is in it.
 */
export function Grows({ className, inner, children, ...rest }: { className?: string; inner?: string; children: ReactNode } & Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>): React.JSX.Element {
  const outer = useRef<HTMLDivElement>(null)
  const held = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = outer.current
    const body = held.current
    if (!box || !body) return
    let wide = 0
    const fit = (): void => {
      // Its own border counts in its height (border-box).
      const edge = box.offsetHeight - box.clientHeight
      box.style.transition = body.offsetWidth !== wide || still() ? 'none' : ''
      box.style.height = `${body.offsetHeight + edge}px`
      wide = body.offsetWidth
    }
    // The watch reports as it starts, after the browser's own layout and before the frame is painted: measured here too,
    // the whole page was laid out in the middle of being drawn, once for each such box on it (23 Dec).
    const sized = new ResizeObserver(fit)
    sized.observe(body)
    return () => sized.disconnect()
  }, [])
  return (
    <div ref={outer} className={cn('overflow-clip transition-[height] duration-200 ease-(--mf-ease)', className)} {...rest}>
      <div ref={held} className={inner}>{children}</div>
    </div>
  )
}

/**
 * The Journal's one place to write: a sheet a shade lighter than the page, its edges the banner's, a darker edge under
 * the pointer and while you write. The Day's page, the Week's notes and every field of the Week, Month and Year pages
 * wear it, with its name in WRITE_LABEL at its top (the owner, 15 Dec: "notice the differences in typing input areas").
 * The words in it are set by `[data-write-box]` in main.css: one size, one plain placeholder, no ruled lines.
 */
export const WRITE_BOX = 'relative cursor-text rounded-2xl border bg-foreground/[0.035] px-5 pt-3 pb-2 transition-colors duration-200 hover:border-foreground/20 focus-within:border-foreground/30 focus-within:bg-foreground/[0.05]'
/** A writing box's name, at its top: the Day's caption. */
export const WRITE_LABEL = 'mb-1 text-sm text-muted-foreground'
/** A press on a field's name or hint writes in its words, as a label's would, the caret at their end. */
export const writeHere = (event: React.MouseEvent<HTMLElement>): void => {
  const words = event.currentTarget.querySelector<HTMLElement>('[contenteditable="true"]')
  if (!words || words.contains(event.target as Node) || event.button !== 0) return
  event.preventDefault()
  words.focus()
  const end = document.createRange()
  end.selectNodeContents(words)
  end.collapse(false)
  getSelection()?.removeAllRanges()
  getSelection()?.addRange(end)
}

const ISLAND_COMPACT = 'rounded-lg [&>*]:rounded-none [&>button]:w-full [&>textarea]:border-0 [&>textarea]:bg-transparent [&>textarea]:shadow-none [&>textarea]:focus-visible:ring-0 [&>input]:border-0 [&>input]:bg-transparent [&>input]:shadow-none [&>input]:focus-visible:ring-0'

/**
 * Put the caret in a field beside the page, whatever stands between: the
 * details opening (it may not be drawn yet), or its group folded shut (a
 * folded group is inert, so focus would quietly do nothing). `find` is asked
 * again until the field has the caret, for up to two seconds.
 */
export function focusField(find: () => HTMLElement | null | undefined): void {
  const started = performance.now()
  const ask = (): void => {
    const field = find()
    const shut = field?.closest('[data-details-group]:not([data-open])')?.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')
    if (shut) shut.click()
    else if (field) (field.scrollIntoView({ block: 'nearest', behavior: glideWay() }), field.focus({ preventScroll: true }))
    if ((!field || document.activeElement !== field) && performance.now() - started < 2000) setTimeout(ask, 60)
  }
  ask()
}

/** A details group that folds by its heading, remembered per group; Family, Links and Details start open. */
function FoldingIsland({ title, name, filled, actions, className, children }: { title: ReactNode; name: string; filled?: boolean; actions?: ReactNode; className?: string; children: ReactNode }): React.JSX.Element {
  // The person's own choice, when they made one; else open while it holds something.
  const [chosen, choose] = useStoredChoice(`details-open:${name}`)
  const open = chosen ?? filled ?? OPEN_AT_FIRST.has(name)
  const toggle = (): void => {
    chime(open ? 'fold' : 'open')
    choose(!open)
  }
  return (
    <section data-details-group={name} data-open={open ? '' : undefined} className={cn('mt-2 first:mt-0 has-[[data-island-body]:empty]:hidden', className)}>
      <div className="group/fold flex items-center gap-1 px-1">
        <button type="button" aria-expanded={open} onClick={toggle}
          className="-mx-1 flex min-w-0 flex-1 items-start gap-1 rounded-md px-1 py-1 text-left text-meta text-foreground hover:bg-accent/60">
          {/* On the name's first line, which may wrap (design language, Lists and rows). */}
          <span className="flex h-[1lh] shrink-0 items-center"><ChevronRight aria-hidden className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-[var(--mf-ease)] motion-reduce:transition-none group-hover/fold:text-foreground', open && 'rotate-90')} /></span>
          {/* Wraps rather than cut: in a narrow Details, in the wide letters of the terminal look, "Where it g..." named nothing (13 Dec sheets). */}
          <h2 className="min-w-0 text-pretty break-words text-meta font-semibold"><TermPlain.Provider value>{title}</TermPlain.Provider></h2>
        </button>
        {/* The words fold it; what the name means sits apart, at the end. */}
        {(actions || wordFor(name)) && (
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {actions}
            <TermInfo text={name} />
          </div>
        )}
      </div>
      <div className="grid" style={{ gridTemplateRows: open ? '1fr' : '0fr' }} inert={!open}>
        <div className="min-h-0 overflow-hidden">
          <div data-island-body className={cn(ISLAND, ISLAND_COMPACT, 'mt-1 mb-1')}>{children}</div>
        </div>
      </div>
    </section>
  )
}

/**
 * A popover's islands (Display's Sort and View panel, the Calendar's event and task popovers): a smaller corner than a
 * page's, given by the popover that holds them.
 */
export const POP_ISLANDS = '[&_.mf-island]:rounded-sm'
/** One row of a popover's island: its name in a column of its own on the left, what it is set to on the right. */
// Kept tight: in a 320px popover a roomier row wrapped its choices to two lines ("10 minutes / before", the user, 23 Nov).
// Its name sits at the top, level with the first line of what it names: beside choices that wrap to two lines or a
// field that grows, a name centred on the whole height floated loose (the Calendar's chips, the user, 25 Nov). A switch
// is one line high and stays centred on it.
// A name keeps one line (1 Dec: "New tasks go" wrapped beside its picker): its column is never under 4.75rem and
// grows to the name. In a panel that lays its islands on one grid (main.css .mf-panel-names: Display), every row takes
// the widest name's column, so the pickers start at one edge across the islands.
export const PANEL_ROW = 'grid grid-cols-[minmax(4.75rem,max-content)_minmax(0,1fr)] items-start gap-x-2 px-2 py-1 [&>button[role=switch]]:self-center'
/** A panel row's name: as tall as one line of its fields (28px), its words centred on that line. */
export const PANEL_LABEL = 'flex min-h-7 items-center whitespace-nowrap text-muted-foreground'
/** The field on a panel row's right that shows what is chosen and opens the choices (Display's Grouping, the Calendar's Reminder). */
export const PANEL_FIELD = 'flex min-h-7 w-full min-w-0 items-center justify-between gap-1.5 rounded-md border border-input px-2 text-left'
export function PanelRow({ label, children, className, ...rest }: { label: ReactNode; children: ReactNode; className?: string } & Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>): React.JSX.Element {
  return (
    <div data-panel-row="" className={cn(PANEL_ROW, className)} {...rest}>
      <div className={PANEL_LABEL}>{label}</div>
      {children}
    </div>
  )
}

/**
 * A tick box in the app's own look, never the browser's: a small square, filled in the accent with a tick once ticked.
 * Only the mark: the row or button holding it is what is pressed, and says role="checkbox" (a list of things to pick,
 * never settings: those are switches).
 */
export function TickBox({ on, className }: { on: boolean; className?: string }): React.JSX.Element {
  return (
    <span aria-hidden className={cn('flex size-4 shrink-0 items-center justify-center rounded-sm border transition-colors duration-150', on ? 'border-[var(--tt-brand-color-400)] bg-[var(--tt-brand-color-400)] mf-on-accent' : 'border-input', className)}>
      {on && <Ticked className="size-3" />}
    </span>
  )
}

/** One action in a popover's island, among its PanelRows (the Journal's Day and Week ⋯): an icon, its name, a press. */
export function PanelAction({ icon: Icon, label, onClick, ...rest }: { icon: React.ComponentType<{ className?: string }>; label: ReactNode; onClick: () => void } & Record<`data-${string}`, string | boolean>): React.JSX.Element {
  return (
    <button type="button" {...rest} onClick={onClick} className="flex w-full cursor-pointer items-center gap-2 px-2 py-1.5 text-left transition-colors hover:bg-accent">
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />{label}
    </button>
  )
}

/** One row of an island: a label on the left, its value or control on the right. */
export function IslandRow({ label, note, children, className }: { label?: ReactNode; note?: ReactNode; children?: ReactNode; className?: string }): React.JSX.Element {
  return (
    <div className={cn('flex items-center justify-between gap-4 px-4 py-2.5', className)}>
      {(label || note) && (
        <div className="min-w-0">
          {label && <div className="text-body text-foreground">{label}</div>}
          {note && <p className="mt-0.5 text-meta leading-relaxed text-muted-foreground">{note}</p>}
        </div>
      )}
      {children !== undefined && <div className="flex min-w-0 shrink-0 items-center gap-2 text-control">{children}</div>}
    </div>
  )
}

/**
 * A row of buttons in a card or notice, with an optional quiet fact on its left. Buttons never break or run past the
 * card's edge (look.md: "Buttons keep their width"): where they do not fit beside the fact, they drop under it
 * together, and where they do not fit in one line at all, they wrap as whole buttons. A row of buttons in a box of
 * set width is drawn with this, never a plain `flex` row (the owner, 12 Dec, "Still open" in quick capture: "Ad…").
 */
export function ActionRow({ lead, children, className, ...rest }: { lead?: ReactNode; children: ReactNode; className?: string } & Omit<React.HTMLAttributes<HTMLDivElement>, 'children'>): React.JSX.Element {
  return (
    <div data-action-row="" className={cn('flex flex-wrap items-center gap-x-1 gap-y-0.5', className)} {...rest}>
      {lead !== undefined && <span className="mr-auto flex min-w-0 items-center gap-1.5">{lead}</span>}
      <span className="flex flex-wrap items-center gap-1">{children}</span>
    </div>
  )
}

/**
 * A quiet hint beside a label (a heading's "Not counted · …"): on the label's line, at its right, when it fits whole;
 * under the label, whole, when it does not. Never broken mid-phrase (the owner, 12 Dec: "you keep ignoring what i
 * have asked regarding line breaks"). Its parent is a `flex flex-wrap` row: the spacer before it takes the line's
 * spare room, so the hint stands at the right, and stays on the first line (it needs none) when the hint drops.
 */
export function SideHint({ children, className }: { children: ReactNode; className?: string }): React.JSX.Element {
  return (
    <>
      <span aria-hidden className="min-w-0 flex-1" />
      <span data-side-hint="" className={cn('whitespace-nowrap font-normal', className)}>{children}</span>
    </>
  )
}
