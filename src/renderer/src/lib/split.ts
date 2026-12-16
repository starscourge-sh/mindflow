import { createContext, useContext, useSyncExternalStore } from 'react'
import { fitsOver, openOver } from './over-page'

/**
 * Split view: the main window's page as panes side by side, each with its own
 * row of tabs (lib/tabs.ts). One of them has the keys at a time (⌃H and ⌃L
 * move between them); the rest wait, and nothing typed reaches them.
 *
 * A page learns which pane it is in from `PaneContext`. Outside the main
 * window's panes (the box, a note's own window) there is no pane, and every
 * check here says yes, so those windows behave as they always have.
 */
export const PaneContext = createContext<string | null>(null)
export const usePane = (): string | null => useContext(PaneContext)

let focused: string | null = null
let count = 1

/** Told when another pane comes to the front: what a pane draws by whether it has the keys (line-numbers.ts) is drawn again. */
const fronts = new Set<() => void>()
export const onFront = (tell: () => void): (() => void) => (fronts.add(tell), () => void fronts.delete(tell))

/** Said by the main window whenever the pane in front, or how many there are, changes. */
export function setPanes(front: string, many: number): void {
  if (focused === front && count === many) return
  focused = front
  count = many
  // Said while the main window draws: told once that is done.
  queueMicrotask(() => fronts.forEach((tell) => tell()))
}

/** The pane with the keys, or null outside the main window. */
export const frontPane = (): string | null => focused
/** More than one pane open. */
export const isSplit = (): boolean => count > 1

/** Whether keys pressed now are for something in `pane`: the pane in front, or anything outside the panes. */
export const keysHere = (pane: string | null): boolean => !pane || !focused || focused === pane

/**
 * For a window key listener inside a page: call it first and stand down when
 * it says no, so J in one pane's list never moves the row in another's.
 */
export function useHere(): () => boolean {
  const pane = usePane()
  return () => (pane === SIDE ? sideHasKeys() : keysHere(pane))
}
/** The sidebar's List (home.tsx), a pane beside the panes: it has the keys while one of its rows has the focus, never for a pointer resting on it. */
export const SIDE = 'sidebar'
export const sideHasKeys = (): boolean => typeof document !== 'undefined' && !!document.activeElement?.closest('[data-side-list]')
/** `useHere` for a list's own keys (↑ ↓, ⌘A, ⌫, x): the page's list stands down while the sidebar's has them. */
export function useListHere(): () => boolean {
  const pane = usePane()
  const here = useHere()
  return () => here() && (pane === SIDE || !sideHasKeys())
}

// --- each pane's note name, for the top bar to show the front one's

const titles = new Map<string, string | null>()
export const titleOf = (pane: string): string | null => titles.get(pane) ?? null
/** The open note's name as it scrolls out of sight, kept for its pane; true when that pane is in front. */
export function keepTitle(pane: string | null, title: string | null): boolean {
  if (pane) titles.set(pane, title)
  return keysHere(pane)
}

// --- how many panes fit side by side

/** Narrower than this, a pane would only show a sliver of its page: one shows at a time, its row carrying every pane's tabs. */
export const PANE_MIN = 360
/** The gap between panes, which is also where a divider is held. */
export const PANE_GAP = 8
/** Whether `many` panes fit side by side in `room` pixels. */
export const panesFit = (many: number, room: number): boolean => many < 2 || room <= 0 || room - PANE_GAP * (many - 1) >= PANE_MIN * many

// --- opening to the side

/** Only the main window splits: the box and a note's own window have one page. */
export const canSplit = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('view') === 'home'

/** "Open to the side" for a row's menu or a note's ⋯ menu, in the main window only. */
export const asideItem = (type: string, id: string): false | { label: string; keys: string; run: () => void } =>
  canSplit() && { label: 'Open to the side', keys: '⌥-click', run: () => openAside(type, id) }


/** Open something in a new tab of the pane in front; `at`, a PDF's page or an EPUB's place. */
export const openNewTab = (type: string, id: string, at?: string): void =>
  void window.dispatchEvent(new CustomEvent('haligtree:new-tab', { detail: { type, id, at } }))

/** Open something in a pane beside the one in front (or beside `from`); `at` as for a new tab. */
export function openAside(type: string, id: string, from?: string | null, at?: string): void {
  const pressed = fitsOver(type) ? takeOver() : null
  if (pressed) return openOver(type, id, pressed.closest('[data-id], [data-note], a, button, [role="button"]') ?? pressed, at)
  window.dispatchEvent(new CustomEvent('haligtree:aside', { detail: { type, id, from, at } }))
}

/**
 * How the click that opens something asked for it, held from the press until
 * just after the click, so a link the editor follows on mouse-up counts too.
 * ⌥-click, as Finder and VS Code use it: to the side. ⌘-click, as a browser's
 * links: a new tab.
 */
let armed: 'aside' | 'tab' | null = null
let disarm: ReturnType<typeof setTimeout> | undefined
/**
 * ⇧⌥-click: over the page (lib/over-page.ts). Asked as ⌥-click is, so every row, card and link that opens to the
 * side on ⌥-click opens over the page on ⇧⌥-click, through `openAside` below; what was pressed is where it grows from.
 */
let over: Element | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (event) => {
    const plain = event.button === 0 && !event.ctrlKey && !event.shiftKey
    over = event.button === 0 && event.shiftKey && event.altKey && !event.metaKey && !event.ctrlKey && canSplit() && event.target instanceof Element ? event.target : null
    armed = over || (plain && event.altKey && !event.metaKey) ? 'aside' : plain && event.metaKey && !event.altKey && canSplit() ? 'tab' : null
    clearTimeout(disarm)
    if (armed) disarm = setTimeout(() => void ((armed = null), (over = null)), 1500)
  }, true)
  window.addEventListener('click', () => {
    // Kept a moment longer than the click, for a link whose note is looked up first (capture-links.tsx follow).
    const was = over
    if (was) setTimeout(() => void (over === was && (over = null)), 1500)
    if (!armed) return
    clearTimeout(disarm)
    disarm = setTimeout(() => void (armed = null), 0)
  }, true)
}
export const asideClick = (): boolean => armed === 'aside'
/** The press of a ⇧⌥-click now being answered, used up in the asking: it opens over the page, not to the side. */
/**
 * The next open asked for goes over the page, from `at`, as a ⇧⌥ press on it says: for a force click on a card
 * (over-page.tsx), which then activates the card so it opens its thing in its own way (a book at the page it shows).
 */
export function armOver(at: Element): void {
  over = at
  armed = 'aside'
  clearTimeout(disarm)
  disarm = setTimeout(() => void ((armed = null), (over = null)), 1500)
}
/** Whether the open now being answered was asked to go somewhere else (over the page, to the side, a new tab). */
export const goingElsewhere = (): boolean => armed !== null
export const takeOver = (): Element | null => {
  const was = over
  over = null
  return was
}
/** Taken: the click that armed it has been used, so nothing else opens that way too. */
export const spendAsideClick = (): void => void (armed = null)
/**
 * The way the click now being answered asked to open (or `how`, a menu's line), kept for an answer that comes only
 * after a wait (a link's note brought in from the vault first): `as(open)` opens it that way, as if that click were
 * still being answered, then lets it go.
 */
export const keepClick = (how: 'aside' | 'tab' | null = armed): (<T>(open: () => T) => T) => (open) => {
  armed = how
  try {
    return open()
  } finally {
    armed = null
  }
}
/** How the click now being answered asked to open, used up in the asking. */
export const takeClick = (): 'aside' | 'tab' | null => {
  const how = armed
  armed = null
  return how
}

// --- a pane's own page width

/**
 * Narrow, Wide or Full for one pane, over the one in Settings: a note read
 * beside another can sit in a column while the other runs edge to edge. Set
 * only while the page is split; on its own, a page follows Settings.
 */
export type PaneWidth = 'narrow' | 'wide' | 'full'
export const PaneWidthContext = createContext<{ width?: PaneWidth; set: (width: PaneWidth) => void } | null>(null)
export const usePaneWidth = (): { width?: PaneWidth; set: (width: PaneWidth) => void } | null => useContext(PaneWidthContext)

// --- which note each pane has open, for a list to mark its row

let open: (string | null)[] = []
const marks = new Set<() => void>()
const followMarks = (tell: () => void): (() => void) => (marks.add(tell), () => void marks.delete(tell))
/** Said by the main window: each pane's open note, left to right (null for a page with none). */
export function setPaneNotes(ids: (string | null)[]): void {
  if (ids.length === open.length && ids.every((id, at) => id === open[at])) return
  open = ids
  marks.forEach((tell) => tell())
}
/** Where a note is open while the page is split: L, M or R, or null. */
function paneMarkOf(id: string): 'L' | 'M' | 'R' | null {
  if (open.length < 2) return null
  const at = open.indexOf(id)
  return at < 0 ? null : at === 0 ? 'L' : at === open.length - 1 ? 'R' : 'M'
}
export const usePaneMark = (id: string): 'L' | 'M' | 'R' | null => useSyncExternalStore(followMarks, () => paneMarkOf(id))
