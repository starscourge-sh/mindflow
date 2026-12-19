import { useEffect, useRef, useState } from 'react'
import { gatherTag, keepIn, type FolderKind } from '@/lib/folders'
import { liveNow } from '@/lib/haligtree'
import { moveToProject } from '@/lib/projects'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useMotionValue, useFollowValue, useTransform, type MotionStyle, type MotionValue } from 'motion/react'
import { AppWindow, Columns2 } from 'lucide-react'

import { chime, click } from '@/lib/sound'
import { detent, edge as edgeTap } from '@/lib/haptics'
import { canSplit } from '@/lib/split'
import { enqueue } from '@/lib/reading-queue'
import { CAPTURE_TYPES } from '../capture-kinds/capture-kind-picker'
import { EASE, still } from '@/lib/motion'
import { edgeScroll } from '@/lib/edge-scroll'
import { cn } from '@/lib/cn'
import { refuse } from './ui'
import { moveToBin } from '@/lib/to-bin'
import { goneAtOnce } from '@/lib/fly-home'
import { toWriting } from '@/lib/capture-links'
import { CarriedCard, GRIP_IN, SEE, swallowClick, swallowRelease, titleOf } from './carry'
import type { Held } from '@/components/paper-crumple-flight'
import { PlaceIcon, SECTIONS } from './places'
import { TAB_AIR, gapIn, setCarry } from './tab-row'
import { cardBox, setLand, takenElsewhere } from './sortable'
import '@/lib/carry-cursor'

/**
 * Whether what is carried is in a folder, from what the lists last read (lib/folders.ts `useFolderOf`): over Writing's
 * top, a gem in no folder was told “Take out of its folder”, and letting go said “Already in no folder” (the owner, 17
 * Dec: "very weird sequence of events"). Not read yet, it counts as in one, as before.
 */
const inAFolder = (source?: { node: HTMLElement; carried: { open?: string } }): boolean => {
  const [type, id] = source?.carried.open ? [source.carried.open.slice(0, source.carried.open.indexOf(':')), source.carried.open.slice(source.carried.open.indexOf(':') + 1)] : [source?.node.dataset.type, source?.node.dataset.id]
  const of = liveNow<Record<string, string>>(type === 'capture' ? 'folders:of:captures' : 'folders:of:nuggets')
  return !of || !id || !!of[id]
}

/**
 * Drag to split, Dia's way with tabs: carry a row, a Home tile, a pinned
 * note, a search result or an @ link over the page, and two tall dashed
 * places come up at its left and right edges. Let go over one and what you
 * carried opens in a new pane on that side. Carried over a pane's row of
 * tabs, a gap opens where it would land, and letting go makes it a tab there.
 *
 * The places and the carried card pull toward each other as they near, the
 * way React Bits' Magnet pulls a thing toward the pointer: within about
 * 120px, on a spring, the place leans out and grows a touch, and the card is
 * drawn in until, over it, it shrinks into a small card inside it. Escape
 * puts it all down. With Reduce motion nothing leans or grows; the places
 * still light.
 *
 * The Matrix's boxes offer no places at all (data-no-split): a card carried
 * there goes to another box, and across its two columns it left its own.
 *
 * The Bin, at the sidebar's foot, is a place of the same family (BinWell, below): the moment something it takes is picked
 * up it grows out of its icon into a well with its name, a row as wide as the sidebar's foot, found without aiming. Its
 * lid lifts as the hand nears, on a spring. On it, the card docks over its mouth as a small tilted tile and the well says “Move to the Bin”;
 * let go, the tile drops in, the lid claps shut and the well settles back into the icon. Leaving, all of it springs back.
 *
 * A row or card that drags inside its own list or board (your own order,
 * the week's days) keeps doing that, with its own lifted
 * picture as the only one: the places come up only while the pointer is
 * truly at the page's left or right edge, narrow, so they never cover a box
 * or a day it could be dropped in, and go again when it comes back in.
 */

export type Side = 'left' | 'right' | 'between'

/**
 * Where the carried card was let go, for the pane it opens to glide out of
 * (panes.tsx), so you see where it went. Kept a moment only: a pane opened
 * any other way never takes it.
 */
let landing: { rect: DOMRect; at: number } | null = null
export const takeLanding = (): DOMRect | null => {
  const was = landing
  landing = null
  return was && performance.now() - was.at < 600 ? was.rect : null
}
/** What was carried: `type:id` to open, a list row in a pane (its id, and which pane), or a tab (which, and whose). */
export type Carried = { open?: string; row?: { pane: string; id: string }; tab?: { pane: string; key: string }; title: string; kind?: string; /** A link to a heading or one line (`^` and its id): the note opens at it, as a click on the link does. */ heading?: string; /** The folder it was carried from under, in the sidebar: it opens there, as a click on it does. */ folder?: string }

/** How near, in px, the pull begins. */
const REACH = 120
/** How near the page's left or right edge a list's own drag goes before the places come up. */
const EDGE = 48
/** A place's width beside a list's own drag: a strip at the edge, never over what it could drop in. The page makes room for it (main.css). */
const NARROW = 104
/** How far a place sits in from the page's side. */
const INSET = 24
/** How far past a list's column, to either side, a list's own drag goes before the places come up. */
const OUTSIDE = 24
/** How far the pointer moves before anything is carried. */
const START = 8

/** Several of one kind, as the card carrying them says it. */
const MANY: Record<string, string> = { nugget: 'gems', question: 'questions', task: 'tasks', card: 'cards' }

/** What can be carried from where the pointer went down, or null for anything else. */
function sourceOf(target: EventTarget | null): { node: HTMLElement; carried: Carried; column: boolean; edgeOnly?: boolean; /** No list drags it (a note under a folder in the sidebar: the folder's row refuses a press inside it, lib/own-press.ts): the card is carried from the first move, over places or not. */ solo?: boolean; /** Several picked, carried by the one in hand: only sidebar places take them, never a split. */ many?: number } | null {
  if (!(target instanceof Element)) return null
  if (target.closest('input, textarea, select, [data-no-split], [role="menu"], [role="separator"]')) return null
  const tab = target.closest<HTMLElement>('[data-tab]')
  const row = tab?.closest<HTMLElement>('[data-tab-row]')
  if (tab && row) return { node: tab, carried: { tab: { pane: row.dataset.tabRow!, key: tab.dataset.tab! }, open: tab.dataset.tabOpen, title: tab.dataset.dragTitle ?? 'New note' }, column: false }
  // Anything in a note that opens something on a click carries as what it opens: a link to a note, a person, a character,
  // a work or a tag, and a chip that says what it opens itself (a citation, `data-drag-open`). People, characters and tags
  // were turned away here, so a page link dragged and "Mary Shelley" beside it did not (the owner, 18 Dec: "why can i drag
  // a page link but i can't drag a source"). Only a link to nothing yet, which makes its page on a click, stays put.
  const chip = target.closest<HTMLElement>('a.tiptap-note-link[data-note], .ProseMirror [data-drag-open]')
  if (chip?.dataset.dragOpen) return { node: chip, carried: { open: chip.dataset.dragOpen, title: titleOf(chip) }, column: false }
  // A #tag typed in the words opens its page on a click too (tokens.ts), so it carries the same; but pressed while the
  // caret is already in it, the press is for fixing its letters, as there, and nothing is carried.
  const tag = target.closest<HTMLElement>('.ProseMirror .tiptap-token[data-token="tag"][data-note^="tag:"]')
  if (tag) {
    const caret = document.getSelection()?.anchorNode
    if (caret && tag.contains(caret) && tag.closest('.ProseMirror')?.contains(document.activeElement)) return null
    return { node: tag, carried: { open: tag.dataset.note!, title: (tag.textContent ?? '').trim() }, column: false }
  }
  if (chip) {
    const raw = chip.getAttribute('data-note') ?? ''
    const [type, id] = raw.includes(':') ? [raw.slice(0, raw.indexOf(':')), raw.slice(raw.indexOf(':') + 1)] : ['capture', raw]
    if (!id) return null
    // Its words alone: a person's face before them may be drawn as their initials ("MS").
    const words = chip.querySelector('.tiptap-note-link-label')?.textContent ?? chip.textContent ?? ''
    const block = chip.getAttribute('data-block')
    const heading = block ? `^${block}` : chip.getAttribute('data-heading') || undefined
    return { node: chip, carried: { open: `${type}:${id}`, title: words.replace(/^@/, '').trim(), ...(heading ? { heading } : {}) }, column: false }
  }
  if (target.closest('[contenteditable="true"]')) return null
  const own = target.closest<HTMLElement>('[data-drag-open]')
  // One in a list of your own order (a pin in the sidebar) moves there first, as a list row does.
  if (own) {
    // The list that holds it drags it, unless the press is inside a part of its row with presses of its own (`data-own-press`):
    // then nothing else carries it, and it was carried only while over a place, its card coming and going between them.
    const row = own.closest('[data-sortable-id]')
    const solo = !!row && !!own.closest('[data-own-press]') && row.contains(own.closest('[data-own-press]'))
    return { node: own, carried: { open: own.dataset.dragOpen, title: titleOf(own), kind: own.dataset.dragKind, folder: own.dataset.dragFolder }, column: !!row, ...(solo ? { solo } : {}) }
  }
  const listed = target.closest<HTMLElement>('[data-row][data-id]')
  const pane = listed?.closest('[data-pane]')?.getAttribute('data-pane')
  // A row of the sidebar's own List look is carried by what it opens, as a row of its tree is: read as no one's, it could
  // be put in order and nothing else, so Favorites, the Bin, the Queue and the page never took it (the owner, 16 Dec:
  // "is there a reason i cant drag into the favorites section?").
  if (listed && !pane && listed.dataset.type && listed.closest('aside') && !listed.closest('[data-group-row]'))
    return { node: listed, carried: { open: `${listed.dataset.type}:${listed.dataset.id}`, title: titleOf(listed), kind: listed.dataset.type }, column: !!listed.closest('[data-sortable-id]') }
  if (!listed || !pane || listed.closest('[data-group-row]')) return null
  // A row that drags into your own order waits until it leaves its column.
  // Any other list row (a task in Today, Upcoming, Later) waits too, until the
  // pointer is at the page's very edge: a row nudged up or down in its list,
  // or carried over the task open beside it, never brings the places up, nor
  // lets go into one by surprise. Today's rows sort by a drag and still wait for the edge (data-split-edge).
  // Several picked travel by the one in hand onto a place in the sidebar (a folder, Writing, the Queue, the Bin, a
  // project), all of them going (the drop reads the picked rows). A split takes one thing, so its places never come up
  // for them (`many`). Before, several picked travelled only as the list's own reorder, which knows no sidebar, and
  // dropped on a Writing folder they did nothing (the owner, 28 Nov: "it only works when i drag 1").
  const picked = listed.hasAttribute('data-picked') ? listed.closest('[data-pane]')!.querySelectorAll('[data-row][data-picked]').length : 0
  // Every list row waits for the page's very edge, a row in your own order too: brought up as it left its column,
  // the page stepped back for the strips while the row was carried to a folder beside the list, and the folder moved
  // from under the pointer (the owner, 29 Nov).
  // Whether it is a task, read now: the list's own drag draws the row afresh while it is carried, and the element held
  // here is then out of the page, with no task row round it to ask (a task let go on a project read "Projects hold tasks").
  const kind = listed.dataset.dragKind ?? (listed.closest('[data-task-row]') ? 'task' : undefined)
  // The card says how many go: "3 notes", "2 tasks".
  const title = picked > 1 ? `${picked} ${kind === 'task' ? 'tasks' : (MANY[listed.dataset.type ?? ''] ?? 'notes')}` : titleOf(listed)
  return { node: listed, carried: { row: { pane, id: listed.dataset.id! }, title, kind }, column: true, edgeOnly: true, ...(picked > 1 ? { many: picked } : {}) }
}

/**
 * What a carried row has to leave before the places come up: for a row in your own order, the whole list it is ordered
 * in (the smallest box in its pane holding all that list's rows, islands and all); for anything else, itself.
 */
const columnOf = (source: NonNullable<ReturnType<typeof sourceOf>>): DOMRect => {
  const row = source.column && !source.edgeOnly ? source.node.closest<HTMLElement>('[data-sortable-id]') : null
  const pane = row?.closest('[data-pane]')
  if (!pane) return source.node.getBoundingClientRect()
  const count = (node: Element): number => node.querySelectorAll('[data-sortable-id]').length
  let list: Element | null = row?.parentElement ?? null
  while (list && list !== pane && count(list) < 2) list = list.parentElement
  while (list && list !== pane && list.parentElement && list.parentElement !== pane && count(list.parentElement) > count(list)) list = list.parentElement
  return (list && list !== pane ? list : source.node).getBoundingClientRect()
}

/**
 * A task list's box and where its rows' ink lies inside it: the top level's left (its ticks), the rows' right. In a narrow
 * window the box runs to the pane's very edge, so the box alone left no room past it for the split's places; the rows'
 * own padding is that room. Read once as the press begins (computed styles), then laid on the box as it scrolls.
 */
const inkOf = (node: HTMLElement | null): { node: HTMLElement; left: number; right: number } | null => {
  if (!node) return null
  const box = node.getBoundingClientRect()
  const rows = [...node.querySelectorAll<HTMLElement>('[data-task-row]')]
  if (!rows.length) return null
  // Every row has the same padding (list-ink); the top level is the row furthest left, a subtask stands in from it.
  const style = getComputedStyle(rows[0])
  const left = Math.min(...rows.map((row) => row.getBoundingClientRect().left)) + parseFloat(style.paddingLeft)
  const right = Math.max(...rows.map((row) => row.getBoundingClientRect().right)) - parseFloat(style.paddingRight)
  return { node, left: Math.max(0, left - box.left), right: Math.max(0, box.right - right) }
}

/** How long the carried card takes to glide back to where it was taken from (let go nowhere, or Esc). */
const GLIDE_MS = 240
/**
 * The spring the card rides to a place it rests at (the Bin's mouth), and back onto the hand as it leaves: a hair under
 * critically damped, settled in about a quarter of a second. Its speed is kept when its aim changes mid-way, so a hand
 * that turns round never meets a stop (it was an ease-out begun afresh at full speed on every change of course).
 */
const DOCK_K = 480
const DOCK_C = 2 * Math.sqrt(DOCK_K) * 0.92
/** The same spring, for what follows a value (the tile's size and tilt, the well's answer to the hand). */
const SPRUNG = { type: 'spring' as const, stiffness: DOCK_K, damping: DOCK_C, mass: 1 }
/** Docked over the Bin's mouth: a small tile, still readable (the card's 13.8px words at 11px), tilted a little, as a thing held over an opening is. */
const TILE = 0.8
const TILT = -5
/** The paper's size against the row's, balled up over the Bin. */
const BALL = 0.55
/** How much of the hand's move over the well the docked tile still follows: held by the Bin, never glued to it. */
const GIVE = 0.18
/**
 * How near the Bin the row in hand starts to fold into paper, in heights of the Bin's well: none past it, balled up with
 * the hand on the well. How folded follows how near, both ways (the owner, 19 Dec: "when you are sufficiently close to
 * the bin, what you are dragging transforms into the crumbled paper").
 */
const PAPER_ZONE = 1.25
/** The ball let go on the Bin falls into its mouth in this long. */
const FALL_MS = 200
/** How far round the Bin's well the hand counts as on it, and how far off the lid starts to lift. */
const WELL_SLOP = 6
const NEAR = 160
/** The Bin, as the sidebar's foot draws it (places.tsx). Asked for as it is drawn, never as this file loads: the two files reach each other. */
const binPlace = (): (typeof SECTIONS)[number] => SECTIONS.find((one) => one.id === 'discarded')!

/** How long a carried thing rests on a folded folder before it springs open (Finder's spring-loaded folders). */
const SPRING_MS = 700

/** Whether a sidebar place takes what is carried: Pinned takes a note (never a task or a list's row), the Queue anything but a task. */
/** What carried things can go to the Bin, as the Bin's one way takes them (lib/to-bin.ts): a row of any list, or a note,
 * gem, page or task carried by what it opens; never a tab, a book or a place. */
const BINNABLE = ['task', 'capture', 'nugget', 'question', 'goal', 'deck', 'card']
const binRefOf = (carried: Carried, node: HTMLElement | undefined): { type: string; id: string } | null => {
  if (carried.tab) return null
  if (carried.row) {
    const type = carried.kind === 'task' || node?.closest('[data-task-row]') ? 'task' : node?.dataset.type
    return type && BINNABLE.includes(type) ? { type, id: carried.row.id } : null
  }
  const at = carried.open?.indexOf(':') ?? -1
  const type = at > 0 ? carried.open!.slice(0, at) : ''
  return BINNABLE.includes(type) ? { type, id: carried.open!.slice(at + 1) } : null
}

/** What carried things can go in Favorites, as their menus' “Add to Favorites” has it: a page, note, gem or question, from any list or by what it opens. */
const PINNABLE = ['capture', 'nugget', 'question']
const pinRefOf = (carried: Carried, node: HTMLElement | undefined): { type: string; id: string } | null => {
  const ref = binRefOf({ ...carried, tab: undefined }, node)
  return ref && PINNABLE.includes(ref.type) ? ref : null
}

/**
 * The row a carried thing was taken from, drawn as itself in the hand (carry.tsx RowFace) and left faded in its list: a
 * list's row, a row of the sidebar. A tab, a link in a note, a card on Home or several picked are carried as the card.
 */
const rowOfSource = (source: { node: HTMLElement; carried: Carried; many?: number }): HTMLElement | null =>
  source.carried.tab || source.many || source.node.closest('.ProseMirror') ? null : source.node.closest<HTMLElement>('[data-row][data-id], [data-side-thing]') ?? (source.node.closest('aside') ? source.node : null)

/** Kinds that are opened, never kept: a person, a character, a work, a tag. Carried from a link, only a pane or a row of tabs takes one. */
const OPENS_ONLY = ['person', 'character', 'work', 'tag']

const takes = (place: HTMLElement, carried: Carried, node: HTMLElement | undefined): boolean => {
  if (place.dataset.binDrop !== undefined) return !!binRefOf(carried, node)
  // The open space of the sidebar's Writing or Gems panel (home.tsx, headless) is a place only for what is moved inside
  // the sidebar (a page out of its folder to the top). A row carried in from a page passes over that whole panel on its
  // way to the Bin or a folder: taken there, the whole panel lit as one dark slab and the card said "Write it out", and a
  // word let go short of the Bin became a page in Writing (the owner, 19 Dec, a word carried to the Bin). It goes to a
  // place that names itself: a folder, Favorites, the Queue, the Bin.
  if (place.dataset.sideTabTree !== undefined && node?.closest('[data-pane]')) return false
  // No folder, queue or Writing keeps a person or a work: lit, it promised a keep that filed "Mary Shelley" as a gem. A tag
  // still goes to a folder, which gathers what carries it.
  const opens = !carried.row && !carried.tab && carried.open ? carried.open.slice(0, carried.open.indexOf(':')) : ''
  if (OPENS_ONLY.includes(opens)) return !!place.dataset.tabRow || (opens === 'tag' && place.dataset.keepDrop !== undefined)
  const task = carried.open?.startsWith('task:') || !!node?.closest('[data-task-row]')
  // Favorites takes a note; the Tags section takes nothing (letting go there did nothing, though it lit).
  if (place.dataset.sideDrop) return place.dataset.sideDrop === 'pinned' && !!pinRefOf(carried, node)
  // A page in the sidebar's tree goes nowhere by being let go in the folder it is already in, or, loose, on Writing's
  // own top: those stay unlit and say nothing, never "Move to the top of Writing" for a page already there (13 Dec).
  const folder = node?.closest<HTMLElement>('[data-side-tab-tree] [data-folder-group]')?.dataset.folderGroup ?? (node?.closest('[data-side-tab-tree]') ? 'none' : null)
  if (folder && (node?.dataset.sideThing ?? node?.dataset.row) !== undefined && place.dataset.keepDrop === folder) return false
  if (place.dataset.queueDrop !== undefined) return !task
  // The sidebar's Tasks row: a task carried onto it leaves its project (home.tsx, `data-project-drop="none"`).
  if (place.dataset.projectDrop === 'none') return task
  // Writing's own row takes a capture (it becomes a page there, lib/capture-links.tsx `toWriting`), and anything kept in
  // a folder (it leaves it, for Writing's top level).
  if (place.dataset.writingDrop !== undefined) return node?.dataset.type === 'capture' || (place.dataset.keepDrop !== undefined && !carried.tab)
  return true
}

/** A note carried over Writing's row or one of its folders: letting go keeps it there. What the card says, or null. */
const toWritingSaid = (place: HTMLElement | null, node: HTMLElement | undefined): string | null => {
  if (!place || node?.dataset.type !== 'capture') return null
  if (place.dataset.writingDrop !== undefined) return 'Write it out'
  return place.dataset.folderList === 'writing' ? `Move to “${place.dataset.folderName ?? 'this folder'}”` : null
}

/** The picked rows of the list a carried row came from, when it is one of them (else none). */
const pickedWith = (carried: Carried): HTMLElement[] => {
  if (!carried.row) return []
  const rows = [...document.querySelectorAll<HTMLElement>(`[data-pane="${CSS.escape(carried.row.pane)}"] [data-row][data-picked]`)]
  return rows.length > 1 && rows.some((row) => row.dataset.id === carried.row!.id) ? rows : []
}

/** A sidebar folder of one list, and a row of the other carried over it. */
const wrongFolder = (place: HTMLElement, node: HTMLElement | undefined): boolean =>
  !!place.dataset.folderList && !!node?.dataset.type && node.dataset.type !== rowKindOf(place.dataset.folderList) && !toWritingSaid(place, node)
/** The row kind a sidebar list's folders hold: Writing's hold notes, Gems' gems. */
const rowKindOf = (list: string): string => (list === 'writing' ? 'capture' : list)

/** `reach`: the card and everything between it and its side of the page, top to bottom: the pointer at the very edge is in it too. */
type Zone = { key: string; side: Side; at: number; left: number; top: number; width: number; height: number; reach: { left: number; right: number; top: number; bottom: number } }
/**
 * Dia's two places: a tall card a little in from each side, centred top to
 * bottom, the same size on both sides and there whole from the start, never
 * a thin strip that grows, beside a list's drag too.
 */
const zonesIn = (area: DOMRect, gaps: number[], column?: DOMRect, edge = false): Zone[] => {
  const full = Math.max(180, Math.min(320, area.width * 0.24))
  // One look for every drag, Home's: a full floating place at each side, never a strip squeezed into the room beside a
  // list (the owner, 29 Nov, a narrow "Open on the left" beside a folder's list and an open note).
  const width = full
  // Nearer square than tall (the owner, 30 Nov: "more square less tall"): a tall card covered the rows beside it, a
  // project to drop on among them.
  const height = Math.round(Math.max(200, Math.min(area.height * 0.6, width * 1.15)))
  const top = area.top + (area.height - height) / 2
  // A place on each divider too, a pane's edge in the middle of the page, for what is not a list's own drag.
  // The same size as the sides': three places, one card (the owner, 29 Nov: "why are they uneven?").
  const middle = width
  return [
    { key: 'left', side: 'left', at: 0, left: area.left + INSET, top, width, height, reach: { left: area.left - 40, right: area.left + INSET + width, top: area.top, bottom: area.bottom } },
    ...(column || edge ? [] : gaps.map((x, at): Zone => ({ key: `gap${at}`, side: 'between', at: at + 1, left: x - middle / 2, top, width: middle, height, reach: { left: x - middle / 2, right: x + middle / 2, top: area.top, bottom: area.bottom } }))),
    { key: 'right', side: 'right', at: gaps.length + 1, left: area.right - INSET - width, top, width, height, reach: { left: area.right - INSET - width, right: area.right + 40, top: area.top, bottom: area.bottom } }
  ]
}
/** How far the pointer is from a place: 0 inside it. */
const distance = (zone: Zone, x: number, y: number): number => {
  const dx = Math.max(zone.left - x, 0, x - (zone.left + zone.width))
  const dy = Math.max(zone.top - y, 0, y - (zone.top + zone.height))
  return Math.hypot(dx, dy)
}

/** Cancel a list's own drag (dnd-kit), as leaving the window would: the carry ends here, so its picture never settles home. */
const dropListDrag = (): void => (takenElsewhere(), void window.dispatchEvent(new Event('visibilitychange')))
/** A task's row is what is carried: it goes into projects, never folders. */
const carriesTask = (source: { node: HTMLElement; carried: Carried } | null | undefined): boolean =>
  source?.carried.kind === 'task' || !!source?.node.closest('[data-task-row]') || source?.node.dataset.type === 'task' || source?.node.dataset.dragKind === 'task'

export function SplitDrop({ onDrop, onRow }: { onDrop: (carried: Carried, at: number) => void; onRow: (carried: Carried, pane: string, at: number) => void }): React.JSX.Element | null {
  const [carried, setCarried] = useState<Carried | null>(null)
  // The row it was taken from, drawn as itself in the hand.
  const [rowFace, setRowFace] = useState<HTMLElement | null>(null)
  // What letting go here will do, said under the pointer: only where a capture is over Writing or a folder of it.
  const [said, setSaid] = useState<string | null | undefined>(undefined)
  // Carried by a list's own drag, which draws its own lifted picture: no second one here.
  const [zones, setZones] = useState<Zone[]>([])
  const [hot, setHot] = useState<string | null>(null)
  // The Bin's well: where it stands while something the Bin takes is carried (null: nothing is), and whether the hand is on it.
  const [well, setWell] = useState<Well | null>(null)
  const [armed, setArmed] = useState(false)
  // How near the well the hand is, 0 far off to 1 on it, and the same sprung: what its lid lifts by (the owner, 30 Nov:
  // "make it feel like tension growing the closer you get to it").
  const binT = useMotionValue(0)
  const binLift = useFollowValue(binT, SPRUNG)
  // Let go on it: the lid claps shut a little past shut and the well dips under what fell in, then both come to rest.
  const clap = useMotionValue(0)
  const dip = useMotionValue(0)
  // The other pane's page it would open in, drawn as a place like the edges'.
  const [takeBox, setTakeBox] = useState<DOMRect | null>(null)
  // A tab carried: over a row of tabs the tab itself is in the hand and the card is put away; over the page, the card
  // and the edges' cards, as for anything carried.
  const [inRow, setInRow] = useState(false)
  const dropRef = useRef({ onDrop, onRow })
  dropRef.current = { onDrop, onRow }
  // The pointer, and where the card is drawn toward.
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  // Where the card is drawn: on the hand, held by the spot taken hold of, moved in the very move the pointer makes
  // (`aimCard`). It trailed the pointer on a 0.3 s tween started afresh at every move, which never caught up while the
  // hand kept moving, and a place's rest could put it far from the hand (the owner, 13 Dec: "the actual grab cursor was
  // way above where the drag item popped in").
  const card = { x: useMotionValue(0), y: useMotionValue(0) }
  // Its size and tilt: itself on the hand, a small tilted tile docked over the Bin's well, sprung both ways.
  const shrink = useMotionValue(1)
  const cardScale = useFollowValue(shrink, SPRUNG)
  const tilt = useMotionValue(0)
  const cardTilt = useFollowValue(tilt, SPRUNG)
  // Where on the card its place is read from: its near end on the hand (0), so it lengthens away from the hand as it
  // speaks, and the list's own card it takes over from lies just so; its middle (1) docked over the Bin's well.
  const anchor = useMotionValue(0)
  const cardAnchor = useFollowValue(anchor, SPRUNG)
  const cardFrom = useTransform(cardAnchor, (t) => `${t * -50}%`)
  // Let go into the Bin, it fades in the last of its fall; put away, it fades as it always did (the card's `exit`).
  const cardFade = useMotionValue(1)
  // Out of sight while its paper stands in its place (folding near the Bin), and back the moment the paper is flat.
  const cardShow = useMotionValue(1)
  const cardSeen = useTransform(() => cardFade.get() * cardShow.get())
  // How near the Bin the hand is, as the paper folds: 0 flat, 1 balled up. Put back, it runs to 0 as the row goes home.
  const fold = useMotionValue(0)
  // Each place's lean toward the pointer and its growth, sprung.
  const lean = { left: useMotionValue(0), right: useMotionValue(0) }
  const grow = { left: useMotionValue(1), right: useMotionValue(1) }
  const leanS = { left: useFollowValue(lean.left, { type: 'tween', duration: 0.3, ease: [0.42, 0, 0.58, 1] as const }), right: useFollowValue(lean.right, { type: 'tween', duration: 0.3, ease: [0.42, 0, 0.58, 1] as const }) }
  const growS = { left: useFollowValue(grow.left, { type: 'tween', duration: 0.3, ease: [0.42, 0, 0.58, 1] as const }), right: useFollowValue(grow.right, { type: 'tween', duration: 0.3, ease: [0.42, 0, 0.58, 1] as const }) }

  useEffect(() => {
    if (!canSplit()) return
    let down: { x: number; y: number; /** The sidebar is showing, left of the page: the way to its places. */ sideLeft?: boolean; /** Something that opens beside (an edge, past the column, the other pane) was reached: the split's cards may show. */ cardsAsked?: boolean; source: NonNullable<ReturnType<typeof sourceOf>>; column: DOMRect; /** Its own place as the press began, before the drag lifts it. */ home: DOMRect | null; /** Carried at least START at some point, even if brought back to where it began. */ travelled?: boolean; /** A task's list (data-task-list) and how far in from its box its rows' ink starts and ends (inkOf). */ rows: { node: HTMLElement; left: number; right: number } | null } | null = null
    let active = false
    let shown: Zone[] = []
    let over: Zone | null = null
    // Where a carried tab's row gap is at.
    let gapped: { pane: string; at: number } | null = null
    // A carried tab's lifted copy, the tab itself in the hand (Chrome's, Safari's, Dia's): where it was, how wide its
    // gap is, how far down its top row it stands, and the glide home when it is let go nowhere.
    let lift: { node: HTMLElement; rect: DOMRect; width: number; down: number; hold: number } | null = null
    // null: lifted, not yet shown either way (on its row, or off it over the page with the edges' cards).
    let liftShown: boolean | null = false
    let home: Animation | null = null
    // Where on the thing it was taken hold of: the card keeps that side under the pointer (scaled to the card, which is smaller), never jumping to its middle.
    let grab = { x: 0, y: 0 }
    // The card's aim, and how far it stands from the hand (`rel`): while that stays the same (on the hand) the card
    // moves with the pointer, never a frame behind. When it changes all at once (it docks over the Bin's well, or leaves
    // it) the card rides there on a spring (`ride`: how far it still is from its aim, and how fast it is closing): the
    // gap closes while the card keeps moving with the hand, so it never trails and never jumps, and a hand that turns
    // round half way takes the card with it at the speed it had.
    let aim = { x: 0, y: 0 }
    /** Its near end for a pointer at `px`: where it was taken hold of, pulled in as far as keeps its far end in the window. */
    const handX = (px: number): number => Math.max(8, Math.min(px - grab.x, window.innerWidth - 8 - (document.querySelector<HTMLElement>('[data-split-card]')?.offsetWidth ?? 0)))
    let rel = { x: 0, y: 0 }
    let ride: { x: number; y: number; vx: number; vy: number; at: number } | null = null
    let frame = 0
    const drawCard = (): void => {
      frame = 0
      if (ride) {
        const now = performance.now()
        // Worked out in steps of 4 ms, 64 ms at the most in one go: a late frame never throws it.
        for (let left = Math.min(64, now - ride.at) / 1000; left > 0; left -= 0.004) {
          const step = Math.min(left, 0.004)
          ride.vx += (-DOCK_K * ride.x - DOCK_C * ride.vx) * step
          ride.vy += (-DOCK_K * ride.y - DOCK_C * ride.vy) * step
          ride.x += ride.vx * step
          ride.y += ride.vy * step
        }
        ride.at = now
        if (Math.hypot(ride.x, ride.y) < 0.3 && Math.hypot(ride.vx, ride.vy) < 6) ride = null
      }
      card.x.jump(aim.x + (ride?.x ?? 0))
      card.y.jump(aim.y + (ride?.y ?? 0))
      drawPaper()
      if (ride) frame = requestAnimationFrame(drawCard)
    }
    // The row in hand as paper (paper-crumple-flight.ts heldSheet): asked for as the row is first moved, while it still
    // stands whole in its list, and laid on the one stage once; null while it is not (or Motion is off, or the stage is
    // busy with a row still flying from ⌫). `shot` is the carry it was asked for, so a late answer never lands on the next.
    let paper: Held | null = null
    let shot = 0
    let carryNo = 0
    // Its picture is being taken: the row waits to fade until it is.
    let pending = false
    // The row taken, faded in its list while it is in the hand, and the sidebar's places marked that take it.
    let taken: HTMLElement | null = null
    let marked: HTMLElement[] = []
    // The pointer, last seen: the paper balls up on the hand.
    let hand = { x: 0, y: 0 }
    // Over the Bin's mouth, where the ball rests while the hand is on the well (null off it).
    let rest: { x: number; y: number } | null = null
    let paperFrame = 0
    /**
     * The paper where the card is drawn, as folded as the hand is near the Bin, the card itself out of sight while it
     * shows. Drawn once a frame, however many of the hand, the fold and the card's springs moved in it: each drawing folds
     * every point of the sheet and draws the scene, and three a move held the page.
     */
    const drawPaper = (): void => void (paper && !paperFrame && (paperFrame = requestAnimationFrame(paintPaper)))
    const paintPaper = (): void => {
      paperFrame = 0
      if (!paper) return
      const el = document.querySelector<HTMLElement>('[data-split-card]')
      const folded = el && carryOn ? fold.get() : 0
      if (!el || folded <= 0) return void (paper.at(0, 0, 0, 0, 1), cardShow.set(1))
      const w = el.offsetWidth
      const docking = cardAnchor.get()
      // Flat, it lies where the card is (its near end on the hand, anchor 0, or its middle, 1, held up by half its
      // height); balled up, in the hand, or over the Bin's mouth once docked there. Laid at the card's middle at every
      // fold, a long row's ball hung half the row's width off the hand, out over the page (keep-walk's frames, 19 Dec).
      const flat = { x: card.x.get() + w * (0.5 - 0.5 * docking), y: card.y.get() }
      const to = rest ?? { x: card.x.get(), y: card.y.get() }
      const ball = { x: hand.x + (to.x - hand.x) * docking, y: hand.y + (to.y - hand.y) * docking }
      paper.at(folded, flat.x + (ball.x - flat.x) * folded, flat.y + (ball.y - flat.y) * folded, w * cardScale.get(), SEE + (1 - SEE) * folded)
      cardShow.set(0)
    }
    // Whether the card is out and the paper may show: from `begin` until the carry is put away, its glide home included.
    let carryOn = false
    const offFold = fold.on('change', drawPaper)
    const offScale = cardScale.on('change', drawPaper)
    const offAnchor = cardAnchor.on('change', drawPaper)
    const dropPaper = (): void => {
      cancelAnimationFrame(paperFrame)
      paperFrame = 0
      shot = 0
      pending = false
      paper?.clear()
      paper = null
      cardShow.set(1)
      fold.jump(0)
    }
    /** The row's picture, taken as it is first moved (it stands whole in its list then), for its paper. */
    const askPaper = (row: HTMLElement): void => {
      if (still() || !window.api.pictureOfRect) return
      const box = row.getBoundingClientRect()
      if (box.width < 40 || box.height < 12 || box.bottom < 0 || box.top > window.innerHeight) return
      const ask = (shot = carryNo)
      pending = true
      void Promise.all([window.api.pictureOfRect({ x: box.left, y: box.top, width: box.width, height: box.height }), import('@/components/paper-crumple-flight')])
        .then(([png, made]) => (png && shot === ask ? made.heldSheet({ left: box.left, top: box.top, width: box.width, height: box.height }, png) : null))
        .then((held) => {
          if (!held) return
          if (shot !== ask || paper) return held.clear()
          paper = held
          drawPaper()
        }, () => undefined)
        // The row fades in its list only once its picture is taken: faded first, the paper wore the faded row.
        .finally(() => {
          if (shot !== ask) return
          pending = false
          if (carryOn) fadeFrom()
        })
    }
    const fadeFrom = (): void => void (taken && (taken.dataset.carriedFrom = ''))
    /** Every place in the sidebar that would take what is in hand, marked from the lift, so the hand sees where it can go. */
    const markPlaces = (): void => {
      if (!down) return
      for (const one of document.querySelectorAll<HTMLElement>('aside :is([data-queue-drop], [data-side-drop], [data-folder-drop], [data-keep-drop], [data-project-drop], [data-writing-drop])')) {
        if (one.matches('[data-side-tab-tree]') || !one.getClientRects().length || one.contains(down.source.node)) continue
        if (!takes(one, down.source.carried, down.source.node) || wrongFolder(one, down.source.node)) continue
        one.dataset.dropCan = ''
        marked.push(one)
      }
    }
    let markFrame = 0
    const letGo = (): void => {
      cancelAnimationFrame(markFrame)
      markFrame = 0
      carryOn = false
      for (const one of marked) delete one.dataset.dropCan
      marked = []
      if (taken) delete taken.dataset.carriedFrom
      taken = null
      setRowFace(null)
      dropPaper()
    }
    // The Bin's well, while something the Bin takes is in hand: where it stands (`welled`), and its box as it is laid out,
    // never as drawn (it grows in, and leans to the hand, by a scale), with the Bin's own button under it.
    let welled: Well | null = null
    const wellBox = (): { left: number; right: number; top: number; bottom: number; bin: HTMLElement } | null => {
      const el = welled && document.querySelector<HTMLElement>('[data-bin-well]')
      const bin = el && document.querySelector<HTMLElement>('[data-bin-drop]')
      if (!welled || !el || !bin) return null
      return { left: welled.left, right: welled.left + welled.width, top: welled.mid - el.offsetHeight / 2, bottom: welled.mid + el.offsetHeight / 2, bin }
    }
    /** Something the Bin takes is in hand: the Bin makes itself a place, out of its own icon (BinWell). */
    const openWell = (): void => {
      if (welled || !down || !binRefOf(down.source.carried, down.source.node)) return
      const bin = document.querySelector<HTMLElement>('[data-bin-drop]')
      const box = bin?.getBoundingClientRect()
      if (!bin || !box?.width) return
      // Motion as it is set now: the lid answers before the split has the carry (`begin` reads it again).
      quiet = still()
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      // A row of the sidebar, as wide as the foot it stands over (home.tsx `data-foot`), as a Mac's sidebars take a
      // thing let go on them: one size from its first frame, its words changing in place, nothing in it moving under
      // the hand, and all of it inside the sidebar. It grows out of the Bin's own icon (`from`), at that icon's height.
      const foot = bin.closest<HTMLElement>('[data-foot]')?.getBoundingClientRect()
      const width = Math.min(foot?.width ?? 11 * rem, window.innerWidth - 16)
      const left = Math.max(8, Math.min(foot?.left ?? box.right - width, window.innerWidth - 8 - width))
      // Half its height (2.75rem, and never under 44px at a small interface size) kept clear of the window's foot.
      // From rest, whatever the last one was left at as it went (dropIn puts it away as it stands).
      binT.jump(0)
      binLift.jump(0)
      clap.jump(0)
      welled = { left, width, mid: Math.min(box.top + box.height / 2, window.innerHeight - 6 - Math.max(22, 1.375 * rem)), from: box.left + box.width / 2 - left }
      setWell(welled)
      document.documentElement.dataset.binOpen = ''
    }
    const closeWell = (): void => {
      delete document.documentElement.dataset.splitPin
      if (!welled) return
      welled = null
      setWell(null)
      setArmed(false)
      binT.set(0)
      binWins = false
      delete document.documentElement.dataset.binOwns
      delete document.documentElement.dataset.binOpen
    }
    // The card is docked over the Bin's well (`follow`): taken off it, it rides back onto the hand, whoever has the carry next.
    let docked = false
    // The card gliding back to where it was taken from (let go where nothing takes it, or Esc), before it goes.
    let backing: { stop: () => void } | null = null
    /** Put back: the card glides onto the thing's own place and only then goes, so it is seen going home, never simply gone. */
    const putBack = (at = down?.home): void => {
      const box = document.querySelector('[data-split-card]')?.getBoundingClientRect()
      if (!at || !at.width || !box || quiet) return reset()
      if (frame) (cancelAnimationFrame(frame), (frame = 0))
      ride = null
      if (queued) (delete queued.dataset.queueHot, delete queued.dataset.folderNo)
      queued = null
      over = null
      shown = []
      active = false
      letSide()
      letTake()
      setZones([])
      setHot(null)
      setSaid(undefined)
      shrink.set(1)
      // Taken back from over the Bin (Esc): the tile is a card again on its way home, and the well goes back into its icon as it leaves.
      tilt.set(0)
      binT.set(0)
      delete document.documentElement.dataset.binHot
      closeWell()
      const how = { duration: GLIDE_MS / 1000, ease: [0.22, 1, 0.36, 1] as const }
      anchor.set(0)
      // Folded near the Bin, it opens flat again on its way home: never a ball sent back to the list.
      const run = [animate(card.x, at.left, how), animate(card.y, at.top + at.height / 2, how), animate(fold, 0, { duration: (GLIDE_MS * 0.6) / 1000, ease: [0.22, 1, 0.36, 1] as const })]
      backing = { stop: () => run.forEach((one) => one.stop()) }
      void run[1].then(() => {
        if (!backing) return
        backing = null
        reset()
      })
    }
    /** The card toward `to`, the pointer at `px`, `py`; `atOnce`: put there with no ride (lifted, or Motion off). */
    const aimCard = (toX: number, toY: number, px: number, py: number, atOnce = false): void => {
      const next = { x: toX - px, y: toY - py }
      // A change of course is one that neither keeps its place by the hand nor its place on the page (a tab row's card
      // riding under the row while the hand moves along it, a tile docked over the Bin giving a little to the hand): only
      // then does it ride there.
      const turned = Math.hypot(next.x - rel.x, next.y - rel.y) > 2 && Math.hypot(toX - aim.x, toY - aim.y) > 2
      if (atOnce || quiet) ride = null
      // From where it is drawn now, at the speed it has: caught half way, it turns round without a stop.
      else if (turned) ride = { x: card.x.get() - toX, y: card.y.get() - toY, vx: ride?.vx ?? 0, vy: ride?.vy ?? 0, at: ride?.at ?? performance.now() }
      rel = next
      aim = { x: toX, y: toY }
      if (frame) cancelAnimationFrame(frame)
      drawCard()
    }
    // The Queue's row in the sidebar, while the carried thing is over it: let go there, it joins the queue.
    // Pinned in the sidebar takes a note the same way (side-menu.tsx).
    let queued: HTMLElement | null = null
    // Rested on a folded folder, it springs open after a moment, as Finder's do, so what is carried can go further in.
    let spring = 0
    // The sidebar, while something carried rests at its top or bottom edge: it scrolls. The list a row came from stops
    // scrolling by itself once the split has the carry (carry.tsx offWindow), so Favorites could not be reached from far down.
    const SIDE_EDGE = 14
    let side: { box: HTMLElement; edge: ReturnType<typeof edgeScroll>; x: number; y: number; rest: number; on: boolean } | null = null
    // Its rows move under a hand held still: what is under it is read again.
    const sideMoved = (): void => void (side && active && follow(side.x, side.y))
    const letSide = (): void => {
      side?.box.removeEventListener('scroll', sideMoved)
      side?.edge.stop()
      window.clearTimeout(side?.rest)
      side = null
    }
    const scrollSide = (px: number, py: number): void => {
      const box = document.querySelector<HTMLElement>('[data-side-scroll]')
      const at = box?.getBoundingClientRect()
      // Only at its very edge, less than half a row in, or just past its top: a row standing first or last is aimed at, and
      // stays under the hand. On the Bin under the list it rests.
      const edged = !!at && px >= at.left && px <= at.right && ((py >= at.top - 48 && py < at.top + SIDE_EDGE) || (py > at.bottom - SIDE_EDGE && py <= at.bottom))
      if (!box || !edged) return letSide()
      if (side?.box !== box) {
        letSide()
        // Once the hand rests there, as a folded folder springs open: one passing over the edge on its way to the Bin moves nothing.
        const one = { box, edge: edgeScroll(box, SIDE_EDGE, 700), x: px, y: py, on: false, rest: window.setTimeout(() => ((one.on = true), one.edge.follow(one.y)), 300) }
        side = one
        box.addEventListener('scroll', sideMoved, { passive: true })
      }
      side!.x = px
      side!.y = py
      if (side!.on) side!.edge.follow(py)
    }
    // Another pane's page, while the carried thing is over it: let go there, it opens there as a new tab.
    let taking: HTMLElement | null = null
    const takeAt = (px: number, py: number): HTMLElement | null => {
      if (!down || document.querySelectorAll('[data-pane]').length < 2) return null
      const from = down.source.carried.tab?.pane ?? down.source.node.closest('[data-pane]')?.getAttribute('data-pane')
      for (const one of document.elementsFromPoint(px, py)) {
        const card = one.closest<HTMLElement>('[data-pane-card]')
        if (card) return card.closest('[data-pane]')?.getAttribute('data-pane') === from ? null : card
      }
      return null
    }
    const letTake = (): void => void (taking && (delete taking.dataset.paneTake, setTakeBox(null)), (taking = null))
    // Read under the carried picture too: over the list's path bar it sits right under the pointer.
    // A row of tabs is read from its bar's box as a carried tab's is (rowAt, below): anywhere on the bar and a little
    // above and below it, never only where a tab or the row itself is hit. Read by hit alone, a list row let go on
    // the middle of a row of tabs opened nothing there in the 20 Nov run (qa/split-tabs.mjs).
    const queueAt = (px: number, py: number): HTMLElement | null => {
      // The Bin's well is the Bin while it is up: all of it and a little round it, never only the small icon under it
      // (an 18px drawing touching two others was the whole target before).
      // Once on it, the hand is on it until it is well off (three times as far): a hand resting at its edge never has the
      // tile docking and leaving, ticking each time.
      const box = wellBox()
      const slop = queued?.dataset.binDrop !== undefined ? WELL_SLOP * 3 : WELL_SLOP
      if (box && px >= box.left - slop && px <= box.right + slop && py >= box.top - slop && py <= box.bottom + slop) return box.bin
      for (const one of document.elementsFromPoint(px, py)) {
        const place = one.closest<HTMLElement>('[data-bin-drop], [data-queue-drop], [data-side-drop], [data-folder-drop], [data-keep-drop], [data-project-drop], [data-writing-drop], [data-tab-row]')
        if (place) return place
      }
      return rowAt(px, py)
    }
    // The panes' pages: the rows of tabs over them are places of their own.
    // Read from its holder, which never moves: the pages themselves step back by a scale while the strips are up (below),
    // and the edges, the strips and "back in from the edge" are the window's, not the scaled page's.
    const area = (): DOMRect | null => {
      const box = document.querySelector('[data-split-area]')?.parentElement?.getBoundingClientRect()
      if (!box) return null
      const under = Math.max(box.top, ...[...document.querySelectorAll('[data-tabs]')].map((one) => one.getBoundingClientRect().bottom))
      return new DOMRect(box.left, under, box.width, box.bottom - under)
    }
    /** Whether the sidebar shows, left of the pages: its rows lie wholly left of their area. Read once, as a press begins. */
    const sidebarLeft = (): boolean => {
      const box = area()
      return !!box && [...document.querySelectorAll('[data-side-row]')].some((one) => { const r = one.getBoundingClientRect(); return r.width > 0 && r.right <= box.left + 1 })
    }
    const dividers = (): number[] => [...document.querySelectorAll('[data-pane-divider]')].map((one) => { const box = one.getBoundingClientRect(); return box.left + box.width / 2 })
    /** The gap in a row of tabs shown no more. */
    const letGap = (): void => {
      gapped = null
      setCarry({ from: down?.source.carried.tab?.key ?? null, width: lift?.width ?? 0, gap: null })
    }
    /**
     * The row of tabs a carried tab is over: anywhere on a top row and a little above and below it (no aiming at a thin
     * strip), and over the row's own arrows or "+" it is the nearest row of that bar, so it is never dropped short.
     */
    const rowAt = (px: number, py: number): HTMLElement | null => {
      for (const bar of document.querySelectorAll<HTMLElement>('[data-tabs]')) {
        const box = bar.getBoundingClientRect()
        if (py < box.top - 16 || py > box.bottom + 16 || px < box.left || px > box.right) continue
        let best: HTMLElement | null = null
        let far = Infinity
        for (const row of bar.querySelectorAll<HTMLElement>('[data-tab-row]')) {
          const edge = row.getBoundingClientRect()
          const off = Math.max(edge.left - px, 0, px - edge.right)
          if (off < far) (far = off), (best = row)
        }
        return best
      }
      return null
    }
    /** The tab taken up: a copy of it, as it looks on its row, laid over the window to follow the pointer. */
    const liftUp = (node: HTMLElement): void => {
      const rect = node.getBoundingClientRect()
      const copy = node.cloneNode(true) as HTMLElement
      // Never counted as a tab, nor opened as one.
      for (const one of [copy, ...copy.querySelectorAll<HTMLElement>('*')]) for (const name of ['data-tab', 'data-tab-open', 'data-drag-title', 'data-tab-close', 'data-no-split', 'id']) one.removeAttribute(name)
      Object.assign(copy.style, { width: `${rect.width}px`, height: `${rect.height}px`, margin: '0', transform: 'none', minWidth: '0', maxWidth: 'none', opacity: '1' })
      // A tab not open is a see-through pill on its row: lifted, it is solid, as a thing picked up is.
      // Its pill is a layer of its own under the words (tab-row.tsx), so a glide widens it without stretching them.
      const pill = copy.querySelector<HTMLElement>('[data-tab-pill]')
      if (pill) pill.style.backgroundColor = 'var(--popover)'
      const look = getComputedStyle(node)
      const holder = document.createElement('div')
      holder.dataset.tabLifted = ''
      holder.setAttribute('aria-hidden', 'true')
      // The row's own colours, read where it stands: the copy is drawn outside it.
      for (const name of ['--mf-tab', '--mf-tab-line', '--mf-tab-edge']) holder.style.setProperty(name, look.getPropertyValue(name))
      Object.assign(holder.style, { position: 'fixed', left: '0', top: '0', zIndex: '81', pointerEvents: 'none', display: 'flex', alignItems: 'stretch', width: `${rect.width}px`, height: `${rect.height}px`, opacity: '0', willChange: 'transform',
        color: look.color, filter: 'drop-shadow(0 6px 14px color-mix(in oklab, var(--mf-shadow-ink) 28%, transparent))' })
      holder.append(copy)
      document.body.append(holder)
      const bar = node.closest('[data-tabs]')?.getBoundingClientRect()
      lift = { node: holder, rect, width: rect.width + TAB_AIR, down: rect.top - (bar?.top ?? rect.top), hold: (down?.x ?? rect.left) - rect.left }
      liftShown = null
    }
    const showLift = (on: boolean): void => {
      if (!lift || on === liftShown) return
      liftShown = on
      lift.node.style.opacity = on ? '1' : '0'
      setInRow(on)
      // Off its row, over the page, a tab has the edges' cards every carry has; back on its row, none. It had a look of
      // its own, the half of a pane outlined, and the owner asked why there were two ways (14 Dec: "cards").
      const box = area()
      shown = on || !box ? [] : zonesIn(box, dividers())
      setZones(shown)
    }
    const unlift = (): void => {
      home?.cancel()
      home = null
      lift?.node.remove()
      lift = null
      liftShown = false
      setInRow(false)
    }
    /** Let go nowhere it can land, or Esc: the tab glides back to its own place, its gap there open until it arrives. */
    const glideHome = (): void => {
      const tab = down?.source.carried.tab
      const place = tab && document.querySelector<HTMLElement>(`[data-tab-row="${CSS.escape(tab.pane)}"] [data-tab="${CSS.escape(tab.key)}"]`)
      const row = place?.closest<HTMLElement>('[data-tab-row]')
      if (!tab || !lift || !place || !row || quiet) return reset()
      const at = [...row.querySelectorAll<HTMLElement>('[data-tab]')].indexOf(place)
      // Where the copy is now: on its row, or where the card is over the page.
      const now = liftShown ? new DOMMatrix(getComputedStyle(lift.node).transform) : null
      const from = now ? { x: now.m41, y: now.m42 } : { x: card.x.get(), y: card.y.get() - lift.rect.height / 2 }
      active = false
      over = null
      gapped = null
      letTake()
      if (queued) (delete queued.dataset.queueHot, delete queued.dataset.folderNo)
      queued = null
      setHot(null)
      setCarry({ from: tab.key, width: lift.width, gap: { pane: tab.pane, at } })
      showLift(true)
      const to = place.getBoundingClientRect()
      const holder = lift.node
      holder.style.transform = `translate(${to.left}px, ${to.top}px)`
      home = holder.animate([{ transform: `translate(${from.x}px, ${from.y}px)` }, { transform: `translate(${to.left}px, ${to.top}px)` }], { duration: 220, easing: 'cubic-bezier(0.42, 0, 0.58, 1)' })
      home.onfinish = () => reset()
    }

    let quiet = still()
    // The places put away while the drag goes on.
    const hide = (): void => {
      letSide()
      letTake()
      active = false
      shown = []
      over = null
      if (queued) (delete queued.dataset.queueHot, delete queued.dataset.folderNo)
      queued = null
      window.clearTimeout(spring)
      gapped = null
      setCarry({ from: null, width: 0, gap: null })
      unlift()
      delete document.documentElement.dataset.splitDrag
      delete document.documentElement.dataset.splitRoom
      setCarried(null)
      setSaid(undefined)
      setHot(null)
      // The Bin's well stays up while the thing is still in hand (the list's own drag has it), its lid still answering
      // the hand (`pullToBin`, on every move): only the hand is off it, and the tile is a card again.
      setArmed(false)
      delete document.documentElement.dataset.binHot
      shrink.set(1)
      tilt.set(0)
      anchor.set(0)
      fold.set(0)
      binWins = false
      delete document.documentElement.dataset.binOwns
      delete document.documentElement.dataset.sideOwns
    }
    const reset = (): void => {
      letGo()
      if (frame) (cancelAnimationFrame(frame), (frame = 0), (ride = null))
      if (backing) (backing.stop(), (backing = null))
      letSide()
      letTake()
      down = null
      active = false
      shown = []
      over = null
      if (queued) (delete queued.dataset.queueHot, delete queued.dataset.folderNo)
      queued = null
      window.clearTimeout(spring)
      gapped = null
      setCarry({ from: null, width: 0, gap: null })
      unlift()
      delete document.documentElement.dataset.splitDrag
      delete document.documentElement.dataset.splitRoom
      delete document.documentElement.dataset.splitPin
      setCarried(null)
      setSaid(undefined)
      setHot(null)
      delete document.documentElement.dataset.binHot
      binT.set(0)
      tilt.set(0)
      clap.jump(0)
      dip.jump(0)
      docked = false
      binWins = false
      delete document.documentElement.dataset.binOwns
      delete document.documentElement.dataset.sideOwns
      closeWell()
    }
    const follow = (px: number, py: number): void => {
      hand = { x: px, y: py }
      x.set(px)
      y.set(py)
      const tab = down?.source.carried.tab
      const tabRow = tab && lift ? rowAt(px, py) : null
      if (tab && lift && tabRow) {
        // Over a row of tabs: the tab itself rides along it at its own height, kept to the row, and the others make
        // way for it where it would land; nothing over the page is lit.
        const box = tabRow.getBoundingClientRect()
        const { at, left } = gapIn(tabRow, Math.max(box.left, Math.min(box.right, px)), tab.key)
        gapped = { pane: tabRow.dataset.tabRow!, at }
        setCarry({ from: tab.key, width: lift.width, gap: { ...gapped, left: left - box.left + tabRow.scrollLeft } })
        tabRow.scrollLeft += px < box.left + 24 ? -12 : px > box.right - 24 ? 12 : 0
        const top = (tabRow.closest('[data-tabs]')?.getBoundingClientRect().top ?? lift.rect.top) + lift.down
        lift.node.style.transform = `translate(${Math.max(box.left - 4, Math.min(box.right - lift.rect.width + 4, px - lift.hold))}px, ${top}px)`
        showLift(true)
        if (over) (over = null), setHot(null)
        letTake()
        if (queued) (delete queued.dataset.queueHot, delete queued.dataset.folderNo), (queued = null)
        return
      }
      // A tab whose first move already took it off its row (a quick flick down) was never shown on the row, so it never
      // "left" it: no cards came up, nothing lit, and let go on the page nothing opened (the owner, 15 Dec: "why is
      // dropping onto page hit or miss").
      if (tab && liftShown !== false) {
        // Off the row, down over the page: the card takes over from the tab, where the pointer is.
        showLift(false)
        aimCard(handX(px), py - grab.y, px, py, true)
      }
      let target: Zone | null = null
      const binHas = binWins
      let toX = handX(px)
      let toY = py - grab.y
      // Over the sidebar (left of the pages, while it shows): its places have it, and the split's cards neither take it nor
      // pull the card toward them, so a row filed into a folder or the Bin never passes an "Open on the left" (the owner,
      // 28 Nov and 2 Dec: "caught in a tug of war between the bin and the left pane drop").
      // A page carried from the sidebar itself (its tree, Favorites) is over the sidebar too: the edges' cards pulled its card
      // off the hand toward "Open on the left" while it moved among the sidebar's own rows.
      const inSidebar = !tab && (!!down?.sideLeft || !down?.source.node.closest('[data-pane]')) && px < (area()?.left ?? 0)
      if (inSidebar) scrollSide(px, py)
      else letSide()
      if (inSidebar) for (const side of ['left', 'right'] as const) (lean[side].set(0), grow[side].set(1))
      for (const zone of inSidebar ? [] : shown) {
        const far = distance(zone, px, py)
        const pull = Math.max(0, 1 - far / REACH)
        const within = px >= zone.reach.left && px <= zone.reach.right && py >= zone.reach.top && py <= zone.reach.bottom
        if ((far === 0 || within) && !binHas) target = zone
        // The place leans out toward the pointer and grows a touch.
        if (zone.side !== 'between') {
          lean[zone.side].set(quiet ? 0 : Math.max(-14, Math.min(14, (px - (zone.left + zone.width / 2)) * 0.1 * pull)))
          grow[zone.side].set(quiet ? 1 : 1 + 0.035 * pull)
        }
        // The card stays on the hand, where it was taken hold of: the place leans and lights, the card never leaves the
        // pointer for it. It rested under the place's words and was drawn a third of the way toward it as the hand neared,
        // so it was seen far from the pointer (the owner, 13 Dec: "the actual grab cursor was way above where the drag item
        // popped in").
      }
      // A place right under the pointer (a project, a folder, a tab row) wins over a card's reach, which runs well past the
      // card itself: a project row at the pane's edge sat inside it, and letting go there opened a split instead, so a
      // drop into a project worked or not by a few pixels (the owner, 30 Nov: "why is dragging into a project hit or miss").
      // Only inside a card's own box does the card win.
      if (target && !tab && distance(target, px, py) > 0) {
        const under = queueAt(px, py)
        if (under && !under.dataset.tabRow && down && takes(under, down.source.carried, down.source.node)) (target = null), (toX = handX(px)), (toY = py - grab.y)
      }
      const found = target ? null : queueAt(px, py)
      // A place that would not take it stays unlit: lit, it promises what letting go there would not do.
      // Several picked take no row of tabs (a tab opens one thing).
      const queue = found && down && (!takes(found, down.source.carried, down.source.node) || (down.source.many && found.dataset.tabRow)) ? null : found
      if (inSidebar || (queue && !queue.dataset.tabRow && queue.dataset.binDrop === undefined)) document.documentElement.dataset.sideOwns = ''
      else delete document.documentElement.dataset.sideOwns
      // Over a row of tabs: the gap it would land in opens there, and the row scrolls on when pressed against its end.
      const row = queue?.dataset.tabRow ? queue : null
      if (row && down) {
        // Something else carried over a row of tabs (a list's row, a link): a gap a tab's usual width opens where it would land.
        const { at, left } = gapIn(row, px, null)
        const box = row.getBoundingClientRect()
        gapped = { pane: row.dataset.tabRow!, at }
        setCarry({ from: null, width: Math.min(120, Math.max(44, box.width / (row.querySelectorAll('[data-tab]').length + 1))) + TAB_AIR, gap: { ...gapped, left: left - box.left + row.scrollLeft } })
        row.scrollLeft += px < box.left + 24 ? -12 : px > box.right - 24 ? 12 : 0
      } else if (gapped) letGap()
      if (queue !== queued) {
        window.clearTimeout(spring)
        const fold = queue?.dataset.keepDrop && queue.dataset.keepDrop !== 'none' ? queue.parentElement?.querySelector<HTMLElement>(`[data-folder-fold="${CSS.escape(queue.dataset.keepDrop)}"][aria-expanded="false"]`) : null
        if (fold) spring = window.setTimeout(() => fold.isConnected && fold.click(), SPRING_MS)
        if (queued) (delete queued.dataset.queueHot, delete queued.dataset.folderNo)
        // A folder of the other list takes no note: it stays unlit, and says why on letting go.
        if (queue && wrongFolder(queue, down?.source.node)) queue.dataset.folderNo = ''
        // A tab carried says nothing until it lands: moving one is one act, one sound.
        // A light tap on the trackpad too, as a row coming over a new place in a list gives (lib/haptics.ts).
        else if (queue) (queue.dataset.queueHot = ''), down?.source.carried.tab || (click('tick'), detent())
        queued = queue
        // On the Bin: its well says what letting go does, in the Bin's red (BinWell); the card says nothing more.
        const onBin = queue?.dataset.binDrop !== undefined
        setArmed(onBin)
        if (onBin) document.documentElement.dataset.binHot = ''
        else delete document.documentElement.dataset.binHot
        // "Not in a folder" (and the Folders heading) take it out of the one it is in.
        // A capture over Writing's row becomes a page there (said first: the row also takes things out of their folders).
        if (down?.source.carried.open?.startsWith('tag:')) setSaid(queue?.dataset.keepDrop && queue.dataset.keepDrop !== 'none' ? `Gather #${down.source.carried.open.slice('tag:'.length)} into “${queue.dataset.folderName ?? 'this folder'}”` : queue ? 'Tags gather into folders' : undefined)
        else if (queue?.dataset.binDrop !== undefined) setSaid(undefined)
        // Said once: where the place shows a well with its own words (Favorites with nothing in it yet), the card's tag is quiet.
        else if (queue?.dataset.sideDrop === 'pinned') setSaid(queue.querySelector<HTMLElement>('[data-drop-well]')?.offsetHeight ? null : 'Add to Favorites')
        else if (queue?.dataset.projectDrop === 'none') setSaid(carriesTask(down?.source) ? 'Take out of its project' : null)
        else if (queue?.dataset.projectDrop) setSaid(carriesTask(down?.source) ? `Move to “${queue.dataset.folderName ?? 'this project'}”` : 'Projects hold tasks')
        else if (down?.source.node.dataset.type === 'capture' && queue?.dataset.writingDrop !== undefined) setSaid(toWritingSaid(queue, down.source.node))
        else if (queue?.dataset.keepDrop) setSaid(carriesTask(down?.source) ? 'Folders keep notes: tasks go in projects' : queue.dataset.keepDrop === 'none' ? (!inAFolder(down?.source) ? 'Already in no folder' : down?.source.node.dataset.type === 'capture' || down?.source.carried.open?.startsWith('capture:') ? 'Move to the top of Writing' : 'Take out of its folder') : `Move into “${queue.dataset.folderName ?? 'this folder'}”`)
        else if (down?.source.node.dataset.type === 'capture') setSaid(toWritingSaid(queue, down.source.node))
        else setSaid(undefined)
      }
      // In the List's Favorites, the room opens where the hand is (side-favorites.tsx).
      if (queue?.dataset.sideDrop) window.dispatchEvent(new CustomEvent('haligtree:side-over', { detail: { y: py } }))
      // Over a place in the sidebar (Writing, a folder, the Queue, Favorites) the card stays on the hand: the place lights
      // and the card's words name it. It used to rest just under the place's box, which for Writing's whole tree was the
      // sidebar's very foot, some 500px from the pointer, and which, carried across a column of folders, left the card
      // trailing row by row behind the hand (the owner, 13 Dec: "the actual grab cursor was way above where the drag
      // item popped in").
      // On the Bin's well the card docks over its mouth as a small tilted tile, its title still read, ridden there on a
      // spring, and it still gives a little to the hand (GIVE), so it is held there, never glued. Anywhere else, however
      // near, it stays on the hand at its own size. It was drawn toward the Bin from 200px off and shrunk as it came, to
      // a sixth of its size on it: full width above the Bin, then a speck, never a thing held over a place (the owner,
      // 16 Dec: "does not look nor feel premium AT ALL"). With Motion off it stays on the hand: nothing travels.
      const dock = queue?.dataset.binDrop !== undefined && !quiet ? wellBox() : null
      if (dock) {
        // The card's own size (14rem by some 2.2rem, before it is first drawn: taken up by the split on the well itself).
        const tile = document.querySelector<HTMLElement>('[data-split-card]')
        const rem = tile?.offsetWidth ? 0 : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
        const half = { x: ((tile?.offsetWidth || 14 * rem) * TILE) / 2, y: ((tile?.offsetHeight || 2.2 * rem) * TILE) / 2 }
        const mid = { x: (dock.left + dock.right) / 2, y: (dock.top + dock.bottom) / 2 }
        // As paper, the ball rests on the lip over the Bin's mouth, drawn over the well, its words clear beside it. As the
        // card (Motion's stage busy), it rests wholly above the well, never behind it: tucked behind the well's lip it
        // was cut in half by the well's edge (the owner, 19 Dec: "ASSUMPTION" half cut).
        const mouth = paper ? document.querySelector('[data-bin-well] [data-bin-mouth]')?.getBoundingClientRect() : null
        // The ball rests over the mouth, its middle on the mouth's top edge where the lid lifts, giving a little to the
        // hand; the row's copy under it (out of sight while the paper shows) stays whole in the window all the same:
        // centred on a mouth some 40px in, a wide row's ran 207px off the window's left edge (keep-walk, 19 Dec). It was
        // held at the well's own top, 21px over the mouth's middle, and a hand on the well's left end gave it 14px more to
        // the left: 25px off the mouth, beside it rather than over it (gestures, 19 Dec).
        rest = mouth ? { x: mouth.left + mouth.width / 2 + (px - mid.x) * GIVE, y: mouth.top + (py - mid.y) * GIVE } : null
        toX = Math.max(8 + half.x, Math.min(window.innerWidth - 8 - half.x, (rest?.x ?? mid.x + (px - mid.x) * GIVE)))
        toY = rest?.y ?? dock.top - half.y - 4 + (py - mid.y) * GIVE
      } else rest = null
      // How near the Bin the hand is, 0 past one and a quarter of its well's height away to 1 on it: what the paper folds
      // by and the card shrinks and tilts by, both ways, so nothing snaps as the hand crosses the well's edge.
      const well = !quiet && down && !down.source.carried.tab && binRefOf(down.source.carried, down.source.node) ? wellBox() : null
      const off = well ? Math.hypot(Math.max(well.left - px, 0, px - well.right), Math.max(well.top - py, 0, py - well.bottom)) : Infinity
      const near = dock ? 1 : well ? Math.max(0, Math.min(1, 1 - off / ((well.bottom - well.top) * PAPER_ZONE))) : 0
      aimCard(toX, toY, px, py)
      const take = target || queue ? null : takeAt(px, py)
      if (take !== taking) {
        letTake()
        if (take) (take.dataset.paneTake = ''), down?.source.carried.tab || click('tick')
        taking = take
      }
      // Measured as it goes: the pages ease aside for the edges' places while the drag begins.
      if (take) {
        const box = take.getBoundingClientRect()
        setTakeBox((was) => (was && Math.abs(was.left - box.left) < 1 && Math.abs(was.width - box.width) < 1 && Math.abs(was.top - box.top) < 1 ? was : box))
      }
      // Only the Bin takes it in smaller, as the hand nears it: over any other place it keeps its size, so where it was
      // taken hold of stays under the pointer. As paper it balls up smaller still, a ball a hand throws.
      shrink.set(1 - (1 - (paper ? BALL : TILE)) * near)
      tilt.set(paper ? 0 : TILT * near)
      fold.set(paper ? near : 0)
      anchor.set(dock ? 1 : 0)
      docked = !!dock
      const was = (over as Zone | null)?.key ?? null
      over = target
      if ((target?.key ?? null) !== was) {
        setHot(target?.key ?? null)
        // A firm tap as the hand comes onto a card, as the Bin's pull ends in one: the place is felt, not only heard.
        if (target) (click('tick'), still() || edgeTap())
      }
    }
    // The Bin's answer as the hand comes near its well (within NEAR px of its edge): its lid lifts with the distance, on
    // a spring (`binLift`), wide open on it. It says nothing on the way: one tick and one tap as the hand comes onto it
    // (`follow`). It swelled over a red square and climbed a scale of three notes on the way in, which read as an alarm
    // (the owner, 16 Dec).
    const BIN_WINS = 150
    const BIN_HOLD = 50
    let binWins = false
    const pullToBin = (px: number, py: number): void => {
      const bin = document.querySelector<HTMLElement>('[data-bin-drop]')
      const takesIt = !!bin && !!down && !down.source.carried.tab && !!binRefOf(down.source.carried, down.source.node)
      const box = takesIt ? wellBox() ?? bin!.getBoundingClientRect() : null
      const mid = box ? { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 } : null
      // Over one of the split's cards the card is what is meant: no pull toward the Bin there (a beam ran from the card
      // all the way to the Bin, the owner, 30 Nov: "wtf").
      // On or right round a card (its own box and a margin, not its tall reach, which runs down past the Bin's level).
      const cardsOut = !!down?.sideLeft && px < (area()?.left ?? 0)
      const onCard = !cardsOut && shown.some((zone) => px >= zone.left - 40 && px <= zone.left + zone.width + 40 && py >= zone.top - 24 && py <= zone.top + zone.height + 24)
      // Close in (BIN_WINS), the Bin has it whatever lies round it; further out a card has it. One owner at a time, so the
      // two never take turns lighting as the hand crosses from a card to the Bin (the owner, 30 Nov: "the two are fighting").
      // Held with a margin both ways, so a hand resting near the line never flips the two back and forth: the Bin keeps it
      // until the hand is well away (BIN_WINS + BIN_HOLD), and a card that has it keeps it until the hand is well in.
      // Over the sidebar the cards are out of play, so the Bin takes it at its usual reach.
      const far = mid ? Math.hypot(px - mid.x, py - mid.y) : Infinity
      binWins = far < (binWins ? BIN_WINS + BIN_HOLD : over && !cardsOut ? BIN_WINS - BIN_HOLD : BIN_WINS)
      // While the Bin has the hand, the split's cards step back out of the way: one place on offer at a time.
      if (binWins) document.documentElement.dataset.binOwns = ''
      else delete document.documentElement.dataset.binOwns
      const inReach = !cardsOut && shown.some((zone) => px >= zone.reach.left && px <= zone.reach.right && py >= zone.reach.top && py <= zone.reach.bottom)
      // How far the hand is from the well's edge: nothing on it.
      const off = box ? Math.hypot(Math.max(box.left - px, 0, px - box.right), Math.max(box.top - py, 0, py - box.bottom)) : Infinity
      const t = box && (binWins || (!onCard && !inReach)) ? Math.max(0, Math.min(1, 1 - (off - WELL_SLOP) / NEAR)) : 0
      // Motion off: the lid is open on it and shut off it, with nothing between.
      binT.set(quiet ? Math.floor(t) : t)
    }
    /**
     * Let go on the Bin: the tile drops into the well's mouth, behind its face, and is gone; the lid stays open until it
     * is in, then claps shut a little past shut; the well dips under it and comes to rest; and only then is all of it
     * put away, the well going back into its icon. A press cuts it short (onDown). Before, the card simply went and the
     * Bin's icon snapped back: the end had no weight. `shut` is told as the lid claps shut (or at once, with nothing to
     * show): the Bin's sound and the notice wait for it (lib/to-bin.ts), so the thing is seen going in, then said.
     */
    const dropIn = (shut: () => void): void => {
      const box = wellBox()
      if (!box || quiet) return (shut(), reset())
      if (frame) (cancelAnimationFrame(frame), (frame = 0))
      ride = null
      if (queued) (delete queued.dataset.queueHot, delete queued.dataset.folderNo)
      queued = null
      over = null
      shown = []
      active = false
      letTake()
      setZones([])
      setHot(null)
      // The hand is free again from this frame: its own cursor, not the carry's.
      delete document.documentElement.dataset.splitDrag
      delete document.documentElement.dataset.splitPin
      shrink.set(0.5)
      tilt.set(0)
      // As paper, the ball drops into the Bin's mouth, gathering speed, and is gone as the lid claps shut on it.
      const mouth = document.querySelector('[data-bin-well] [data-bin-mouth]')?.getBoundingClientRect()
      if (paper && fold.get() > 0 && mouth) paper.fall(mouth.left + mouth.width / 2, mouth.top + mouth.height / 2 + 4, FALL_MS, () => {})
      const run = [
        // It gathers speed as a thing that falls does, and ends wholly behind the well's face; only then is it faded away.
        animate(card.y, (box.top + box.bottom) / 2 + 2, { duration: 0.2, ease: [0.11, 0, 0.5, 0] as const }),
        animate(card.x, (box.left + box.right) / 2, { duration: 0.2, ease: EASE }),
        animate(cardFade, 0, { duration: 0.06, delay: 0.16, ease: 'linear' }),
        animate(clap, [0, 0, -1.16, -0.96, -1], { duration: 0.46, times: [0, 0.3, 0.6, 0.8, 1], ease: 'easeInOut', onUpdate: (at) => void (at < -1.05 && shut()) }),
        animate(dip, [0, 0, 3, -0.8, 0], { duration: 0.46, times: [0, 0.36, 0.6, 0.82, 1], ease: 'easeInOut' })
      ]
      backing = { stop: () => (run.forEach((one) => one.stop()), shut()) }
      // In: the hand has let go, so the well is the Bin by name again, in its quiet ink, as the lid shuts.
      void run[0].then(() => void (backing && setArmed(false)))
      void run[3].then(() => {
        shut()
        if (!backing) return
        backing = null
        // Shut and at rest: put away as it stands, shrinking back into its icon as it fades. Its lift and lid were set to
        // rest here at once, so the well's first frame on its way out was already icon-sized: it jumped 55 of its 89px in
        // 50 ms on the owner's setup. The next well starts from rest instead (openWell).
        reset()
      })
    }
    const begin = (px: number, py: number): void => {
      const box = area()
      if (!box || !down) return
      const started = performance.now()

      active = true
      quiet = still()
      // Drawn only once asked for: a carry taken up by a place (the Bin, a folder) has none, so none can show or count.
      shown = down.source.many || !down.cardsAsked ? [] : zonesIn(box, dividers(), down.source.column ? down.column : undefined, !!down.source.edgeOnly)
      const tabbed = down.source.carried.tab
      if (tabbed) {
        // A tab is taken up as itself (liftUp), on its row; the edges' cards come up as it leaves the row (showLift).
        shown = []
        liftUp(down.source.node)
        setCarry({ from: tabbed.key, width: lift!.width, gap: null })
      }
      // Both sides, as Home shows them, whichever edge brought them up (the owner, 29 Nov: "is there a reason only one opens now?").
      document.documentElement.dataset.splitDrag = ''
      // The places float over the page, as Home has them, never squeezing it (the owner, 29 Nov: "why are the panes
      // taking space and squeezing everything when they should have been floating?"): nothing steps back for them.
      // Pinned's "Drop here to pin" comes up only for what it takes (home.tsx).
      if (pinRefOf(down.source.carried, down.source.node)) document.documentElement.dataset.splitPin = ''
      document.getSelection()?.removeAllRanges()
      // A list row in your own order already sounded its lift; anything else lifts now.
      if ((!down.source.column || down.source.edgeOnly || down.source.solo) && !tabbed) chime('lift')
      // The card starts where the thing was, held by the spot taken hold of, not flying in from the corner.
      const from = down.source.node.getBoundingClientRect()
      // Sideways, a little way into its near end, where a list's own card is held (carry.tsx Hand): one takes over from the
      // other with nothing moving. Taken from the thing's first few pixels, that much nearer its edge.
      grab = { x: Math.max(0, Math.min(GRIP_IN, down.x - from.left)), y: Math.max(-14, Math.min(14, down.y - (from.top + from.height / 2))) }
      // At its near end from the first frame: the last carry's spring, come off the Bin, slid the next card in from 74px off the hand.
      anchor.jump(0)
      cardAnchor.jump(0)
      aimCard(handX(px), py - grab.y, px, py, true)
      cardScale.jump(1)
      cardTilt.jump(0)
      cardFade.jump(1)
      for (const side of ['left', 'right'] as const) (leanS[side].jump(0), growS[side].jump(1))
      setZones(shown)
      // The row itself in the hand, faded in its list (once its picture for the paper is taken), and every place that takes it marked.
      taken = rowOfSource(down.source)
      setRowFace(taken)
      carryOn = true
      if (!pending) fadeFrom()
      for (const one of marked) delete one.dataset.dropCan
      marked = []
      // The places marked a frame on: the lift's own frame draws the card, the well and the faded row, and each marked
      // place restyles the sidebar, all of it in one task held the page past 50 ms (keep-walk, 19 Dec: 59 ms on the lift).
      cancelAnimationFrame(markFrame)
      markFrame = requestAnimationFrame(() => ((markFrame = 0), carryOn && markPlaces()))
      setCarried(down.source.carried)
      setSaid(down.source.node.dataset.type === 'capture' ? null : undefined)
      follow(px, py)
      // Up with the pointer already in a place (a list against the page's edge): the card is simply at rest there.
      if (over) (aimCard(aim.x, aim.y, px, py, true), cardScale.jump(shrink.get()))
      // Timed, as the paper's steps are: a slow lift says whether it was this or the render after it (keep-walk reads it).
      performance.measure('carry: lift', { start: started })
    }
    const onDown = (event: PointerEvent): void => {
      // A tab or card still gliding home is home at once: the next press is never kept waiting on it.
      if (home || backing) reset()
      if (event.button !== 0 || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
      const source = sourceOf(event.target)
      carryNo++
      down = source && { x: event.clientX, y: event.clientY, source, column: columnOf(source), home: source.node?.getBoundingClientRect() ?? null, rows: inkOf(source.node.closest<HTMLElement>('[data-task-list]')),
        // Only a row carried in from a page's list: a pin or row carried within the sidebar stays the sidebar's own drag.
        sideLeft: !!source.node.closest('[data-pane]') && sidebarLeft(),
        // Anything not a list's own row (a card on Home, a link, a tab) is carried for the split from the start.
        cardsAsked: !source.column }
    }
    const onMove = (event: PointerEvent): void => {
      if (!down || home || backing) return
      if (!(event.buttons & 1)) return reset()
      // The few pixels a press may wander before it is a carry count only before it has become one: once carried, a hand
      // coming back past where it pressed is still a move. Dropped there, a page carried down beside the Bin and quickly
      // back up its tree kept its card a whole move (45px) under the hand as it passed its own starting row (14 Dec).
      if (!down.travelled && Math.hypot(event.clientX - down.x, event.clientY - down.y) < START) return
      // Picked up: if the Bin takes it, the Bin is a place from this move on, and its lid answers the hand on every move,
      // whoever has the carry (a list's own drag too: a page carried down the sidebar's own tree is the tree's until it
      // is on a place, and the Bin gave no sign it was near).
      if (!down.travelled) {
        const started = performance.now()
        openWell()
        // Its picture for the paper it becomes near the Bin, taken while the row still stands whole in its list.
        const row = welled ? rowOfSource(down.source) : null
        if (row) askPaper(row)
        // Timed, as the lift is: the first move's own share of a slow pick-up (keep-walk reads it).
        performance.measure('carry: pick-up (the well, the picture asked)', { start: started })
        // Favorites says it takes it from the pick-up too, where its heading is there to say it: with no Favorites yet its
        // place opens a row of its own, which would move a sidebar's rows from under the hand, so that waits (`begin`).
        if (pinRefOf(down.source.carried, down.source.node) && !down.source.node.closest('[data-side-drop="pinned"]') && (!down.source.node.closest('aside') || document.querySelector('.mf-pin-head'))) document.documentElement.dataset.splitPin = ''
      }
      down.travelled = true
      if (welled) pullToBin(event.clientX, event.clientY)
      // Every move places the card, whoever has the carry. Handed back to the list (`hide`, below), the card fades out over
      // a tenth of a second; left where the last move put it, it sat a whole move behind the hand for those frames, wordless,
      // while the list's own card came up on the hand (round 6, 14 Dec: a page taken off quickly from beside the Bin up the
      // sidebar's Writing tree, 45px behind at the move it left the Bin's reach). Placed at once, never glided: a glide set off
      // from its last place kept it that same move behind (round 8).
      // Only a tile just taken off the Bin's well rides back (and keeps riding until it is there): put on the hand at once
      // from over the well, it jumped the whole way in the frame it began to fade.
      const onHand = (): void => {
        const riding = docked || !!ride
        docked = false
        aimCard(handX(event.clientX), event.clientY - grab.y, event.clientX, event.clientY, !riding)
      }
      if (!active) onHand()
      if (down.source.column) {
        // A list's own drag first: the places only while the pointer is at the page's edge.
        const box = area()
        const px = event.clientX
        // Over the sidebar's Queue or Pinned (not the one it came from): it can go there too.
        const side = queueAt(px, event.clientY)
        // Near the Bin (its pull's reach) the carry stays the split's: over the sidebar on the way there it was handed back
        // to the list, and the Bin's tension never built until the hand was on it (the owner, 30 Nov).
        const bin = document.querySelector<HTMLElement>('[data-bin-drop]')?.getBoundingClientRect()
        // Over the list's own column the list keeps it, however near the Bin: the Bin's reach ran into the list's lower rows,
        // and a row carried there lit nothing and said nothing, a folded group's row included, until the hand moved off
        // (qa/groups.mjs sweep). Read across only: for a list's row the column is the row the press began on, as wide as its
        // list but one row tall.
        const inColumn = px >= down.column.left - OUTSIDE && px <= down.column.right + OUTSIDE
        const nearBin = !inColumn && !!bin && !!binRefOf(down.source.carried, down.source.node) && Math.hypot(px - (bin.left + bin.width / 2), event.clientY - (bin.top + bin.height / 2)) < 220
        const elsewhere = (!!side && !side.contains(down.source.node)) || nearBin
        // Into another pane: the list it came from has nothing there, so the carry is the split's from the moment it
        // crosses, the cards up and a project, folder or tab there taking it. Before, only a project row there brought
        // them up, and let go anywhere else in that pane the row was reordered in its own list at that height (the owner,
        // 30 Nov: "the panes only open as i hover on a project", "all it did was move up after i dropped it").
        const home = down.source.node?.closest('[data-pane]')
        const there = document.elementsFromPoint(px, event.clientY).map((one) => one.closest('[data-pane]')).find(Boolean)
        const otherPane = !!home && !!there && there !== home
        // The left edge brings no places while the sidebar lies past it: that way is the way to its folders, and a row
        // filed there passed through "Open on the left" every time (the owner, 28 Nov: "why does this keep happening").
        // The right edge still brings both up.
        const nearEdge = !!box && ((px >= box.left && px < box.left + EDGE && !down.sideLeft) || (px <= box.right && px > box.right - EDGE))
        // Over a place on the page that takes rows (a page's tab): the list's own drag has it there, even at the page's
        // edge. The first tab of a page stands in that edge, and carried onto it a row was offered a split, never the tab.
        // Looked for only at the edge (or with the places up): a carry down the middle of a long list reads nothing more.
        const onPlace = (nearEdge || active) && document.elementsFromPoint(px, event.clientY).some((one) => !!one.closest('[data-row-drop]'))
        // Over the list it is ordered in, the list's own drag has it, at the window's edge too: a row reordered in a list
        // against the edge brought both places up and the window stepped back inside a frame (23 Nov).
        const inList = !down.source.edgeOnly && px >= down.column.left - OUTSIDE && px <= down.column.right + OUTSIDE && event.clientY >= down.column.top && event.clientY <= down.column.bottom
        // Over a task list's own rows (its box, from its left edge in): the list's drag is aiming in its column, an outdent
        // a little left of the tree line or an indent right of it. In a narrow window that left edge lies inside the edge's
        // band, and moving left to make a subtask a task of its own brought up "Open on the left" (the owner, 30 Nov, item
        // 287). Only past the list's own left (or right) edge, toward the window's, do the places come up.
        const rows = down.rows?.node.isConnected ? down.rows.node.getBoundingClientRect() : null
        const inRows = !!rows && !!down.rows && px >= rows.left + down.rows.left && px <= rows.right - down.rows.right && event.clientY >= rows.top && event.clientY <= rows.bottom
        const atEdge = nearEdge && !onPlace && !inList && !inRows
        // Out past the list's own column to either side (Pages' rows sit in a narrow column): the list is left, the places come up.
        const out = !down.source.edgeOnly && (px < down.column.left - OUTSIDE || px > down.column.right + OUTSIDE)
        // Several picked go only to a place that takes them all (a folder, Writing, the Queue, the Bin, a project).
        // Over the sidebar the carry is the split's and stays so (its places are there, the cards faded): handed back to
        // the list each time the hand left a place, it came up again on the next, and the row's own ghost jumped about the
        // list between (the owner, 2 Dec).
        const overSide = !!box && !!down.sideLeft && px < box.left
        const edge = down.source.many ? (elsewhere && !side?.dataset.tabRow) || overSide : elsewhere || atEdge || out || otherPane || overSide
        // The split's cards are asked for only by what opens beside (an edge, past the column, the other pane): a carry
        // taken up by a place (the Bin's reach, a sidebar folder) never shows them, not even for the frames they fade.
        if (!down.source.many && (atEdge || out || otherPane) && !down.cardsAsked) {
          down.cardsAsked = true
          // Already carried (taken up by a place first): the cards come now.
          if (active && box) (shown = zonesIn(box, dividers(), down.source.column ? down.column : undefined, !!down.source.edgeOnly)), setZones(shown)
        }
        // Back in over its column, away from the edge: they go, and the list's drag carries on.
        // Over a card that is up, it stays up: the full card reaches further in than the edge's band, and pointing at its
        // inner half put both away.
        const overCard = active && shown.some((zone) => px >= zone.reach.left && px <= zone.reach.right && event.clientY >= zone.top && event.clientY <= zone.top + zone.height)
        const back = !elsewhere && !overSide && !out && !otherPane && !overCard && (inList || inRows || onPlace || !box || (!nearEdge && px > box.left && px < box.right) || px < box.left || px > box.right)
        // Carried by nothing else (`solo`): back over the list, only the places go; the card stays in the hand, and the
        // split's cards are asked for again at the next edge.
        if (active && back && !down.source.solo) return (hide(), onHand())
        if (active && back && (shown.length || over)) {
          down.cardsAsked = false
          shown = []
          over = null
          setZones([])
          setHot(null)
        }
        if (!active && !edge && !down.source.solo) return
      }
      if (active) return follow(event.clientX, event.clientY)
      begin(event.clientX, event.clientY)
    }
    const onUp = (event: PointerEvent): void => {
      letSide()
      // Anything carried and let go before the places came up (a row short of the edge, a Home card put back where it was)
      // was a drag, not a click: it does not open (the owner, 29 Nov: "why does changing my mind and placing it back down
      // open it?").
      if (!active && down?.travelled) swallowClick()
      // Let go in its own list (the list's own drag had it all the way): the Bin's well goes back into its icon.
      if (!active || !down) return void ((down = null), closeWell())
      // Let go over its own place: put back, whatever place lies there too (a side's strip reaches over the cards by the
      // page's edge, so a card set back where it was opened on the left, the owner, 29 Nov).
      // Read from where the press began, not the card's box, which the drag has lifted and moved by now.
      const own = down.home
      const back = !!own && event.clientX >= own.left && event.clientX <= own.right && event.clientY >= own.top && event.clientY <= own.bottom
      const side = back ? null : (over as Zone | null)
      // The place it is let go on, read before the drop clears it: taken there, the card settles onto the row it becomes
      // there, by the one landing every drop has (sortable.tsx Landing); only a drop nothing takes, or a refusal, goes back
      // home (the owner, 17 Dec: "it first floats back from where it came, and then pops into the favorites group").
      // Until its row is drawn it settles onto the place's own spot, never the middle of all it holds: Favorites' well, a
      // folder's own row.
      const place = queued
      const spot = place?.querySelector<HTMLElement>('[data-drop-well]') ?? place?.querySelector<HTMLElement>('[data-side-folder]') ?? place
      const settleIn = (into: HTMLElement | null): void => {
        const box = cardBox()
        const icon = document.querySelector('[data-split-card] svg')?.outerHTML
        // Its row there is found by what it opens, or a folder by its own id; with neither, it settles onto the place.
        const id = what.open ?? down?.source.node?.closest<HTMLElement>('[data-side-folder]')?.dataset.sideFolder ?? ''
        if (box && place) setLand({ shot: { id, title: what.title, icon, folded: box.height, within: null }, words: null, box, into, only: place })
        reset()
      }
      const turnDown = (words: string): void => (refuse(words), putBack())
      const what = down.source.carried
      const id = what.open ? what.open.slice(what.open.indexOf(':') + 1) : what.row?.id
      if (back) {
        dropListDrag()
        event.preventDefault()
        swallowClick()
        chime('stay')
        if (what.tab) return glideHome()
      } else if (!side && gapped) {
        dropListDrag()
        event.preventDefault()
        swallowClick()
        dropRef.current.onRow(what, gapped.pane, gapped.at)
      } else if (!side && taking) {
        // Into another pane's page: a new tab there, at the end of its row.
        const pane = taking.closest('[data-pane]')?.getAttribute('data-pane')
        dropListDrag()
        event.preventDefault()
        swallowClick()
        if (pane) dropRef.current.onRow(what, pane, document.querySelectorAll(`[data-tab-row="${CSS.escape(pane)}"] [data-tab]`).length)
      } else if (!side && queued && what.open?.startsWith('tag:')) {
        // A tag from the sidebar onto a folder: everything carrying it gathers there (lib/folders.ts `gatherTag`), as the
        // tag page's "Keep all in a folder…" and the folder's "Gather a tag into …" do. Anywhere else, said where it goes.
        dropListDrag()
        event.preventDefault()
        const keep = queued.dataset.keepDrop
        if (keep && keep !== 'none') void gatherTag(what.open.slice('tag:'.length), { id: keep, name: queued.dataset.folderName ?? 'the folder' })
        else return turnDown('Drop a tag on a folder to gather what carries it there')
      } else if (!side && queued?.dataset.sideDrop) {
        // Into Favorites, every picked row with the one in hand.
        const ref = pinRefOf(what, down.source.node)
        const picked = pickedWith(what).map((row) => ({ type: row.dataset.type ?? '', id: row.dataset.id! })).filter((one) => PINNABLE.includes(one.type))
        // Where a room stands open for it (the List's Favorites), the card settles into it, then onto its row there.
        const room = document.querySelector<HTMLElement>('[data-pin-room][data-here]')
        dropListDrag()
        event.preventDefault()
        if (ref) window.dispatchEvent(new CustomEvent('haligtree:side-drop', { detail: { refs: picked.length ? picked : [ref] } }))
        if (ref) return (swallowClick(), settleIn(room ?? spot ?? null))
      } else if (!side && what.row && toWritingSaid(queued, down.source.node)) {
        // A note onto Writing or one of its folders: kept there, with every picked note if it is one (captures-view.tsx).
        dropListDrag()
        event.preventDefault()
        window.dispatchEvent(new CustomEvent('haligtree:to-writing', { detail: { ids: [what.row.id], folder: queued?.dataset.folderDrop ?? null } }))
      } else if (!side && !what.row && what.open?.startsWith('capture:') && queued?.dataset.writingDrop !== undefined) {
        // A note carried from under its folder in the sidebar onto Writing's top: kept there, as the card said ("Move to
        // Writing"), never back to the Inbox (the owner, 14 Dec).
        dropListDrag()
        event.preventDefault()
        void toWriting([what.open.slice('capture:'.length)], null)
      } else if (!side && queued?.dataset.binDrop !== undefined) {
        // Into the Bin: the tile drops into the well and the lid shuts on it (`dropIn`), with the Bin's own sound and a
        // notice with Undo (lib/to-bin.ts). The row it came from is out of sight in this very frame and its room closes
        // in a glide (fly-home.ts `goneAtOnce`): it used to stand in its list, crumple there for 650 ms and fly over
        // after the notice had said it went (the owner, 16 Dec: "it first disappears, then i see the toast and beam
        // indicating success and then i see it pop in where i dropped it").
        // A picked task carried takes the others picked with it, as onto a project.
        const ref = binRefOf(what, down.source.node)
        dropListDrag()
        event.preventDefault()
        swallowClick()
        if (ref) {
          // Every picked row goes with it, of any kind the Bin takes, as onto a project or a folder.
          const picked = pickedWith(what).map((row) => ({ type: row.closest('[data-task-row]') ? 'task' : row.dataset.type ?? '', id: row.dataset.id! })).filter((one) => BINNABLE.includes(one.type))
          const refs = picked.some((one) => one.id === ref.id) ? picked : [ref]
          if (!still()) edgeTap()
          // A page carried from the sidebar's tree has no name on its row to be found by: the row in hand is the one.
          // The notice and the Bin's own sound wait for its lid to shut on it (`dropIn`).
          let shut = (): void => {}
          const gone = goneAtOnce(refs.map((one) => one.id), down.source.node.closest<HTMLElement>('[data-side-row]'), new Promise<void>((done) => (shut = done)))
          requestAnimationFrame(() => void moveToBin(refs, undefined, undefined, gone))
          return dropIn(shut)
        }
      } else if (!side && queued?.dataset.projectDrop && what.row) {
        // Onto a project under Tasks: a task moves into it, with every picked task if it is one (tasks-view.tsx).
        dropListDrag()
        event.preventDefault()
        if (!carriesTask(down.source)) return turnDown('Projects hold tasks: make it a task first')
        const picked = [...document.querySelectorAll<HTMLElement>('[data-task-row] [data-row][data-picked]')].map((row) => row.dataset.id!).filter(Boolean)
        // Onto Tasks itself ("none"): out of its project, staying in Tasks.
        void moveToProject(picked.includes(what.row.id) ? picked : [what.row.id], queued.dataset.projectDrop === 'none' ? null : { id: queued.dataset.projectDrop, name: queued.dataset.folderName ?? 'the project' })
      } else if (!side && queued?.dataset.keepDrop && (what.row || what.open) && carriesTask(down.source)) {
        // Tasks live in projects, never in folders.
        dropListDrag()
        event.preventDefault()
        return turnDown('Folders keep notes: drop a task on a project under Tasks')
      } else if (!side && queued?.dataset.keepDrop && (what.row || what.open)) {
        // Onto a folder of Folders: kept there, any kind; a list with picked rows answers for all of them (items-view.tsx).
        // A page or note carried from under another folder in the sidebar comes by what it opens (`data-drag-open`).
        dropListDrag()
        event.preventDefault()
        const opened = !what.row && what.open ? [what.open.slice(0, what.open.indexOf(':')), what.open.slice(what.open.indexOf(':') + 1)] : null
        const type = opened ? opened[0] : down.source.node?.dataset.type
        const thing = { type: (['nugget', 'question', 'capture', 'task'].includes(type ?? '') ? type : down.source.node?.closest('[data-task-row]') ? 'task' : 'nugget') as FolderKind, id: opened ? opened[1] : what.row!.id }
        const folder = queued.dataset.keepDrop === 'none' ? null : { id: queued.dataset.keepDrop, name: queued.dataset.folderName ?? 'the folder' }
        // Every picked row with it, from any list (the Inbox's captures too), one notice and one Undo.
        const many = pickedWith(what).map((row) => ({ type: (row.dataset.type ?? thing.type) as FolderKind, id: row.dataset.id! }))
        if (window.dispatchEvent(new CustomEvent('haligtree:keep-drop', { cancelable: true, detail: { folder, thing } }))) void keepIn(many.length ? many : [thing], folder, { titles: { [thing.id]: what.title } })
      } else if (!side && queued?.dataset.folderNo !== undefined && what.row) {
        dropListDrag()
        event.preventDefault()
        const gems = queued.dataset.folderList === 'nugget'
        return turnDown(gems ? 'Gems folders hold gems: make it a gem first' : 'Writing folders hold notes: make it a note first')
      } else if (!side && queued?.dataset.folderDrop && what.row) {
        // Onto a folder in the sidebar: into that group, with every picked row if it is one (items-view.tsx).
        dropListDrag()
        event.preventDefault()
        window.dispatchEvent(new CustomEvent('haligtree:folder-drop', { detail: { group: queued.dataset.folderDrop, ids: [what.row.id] } }))
      } else if (!side && queued && queued.dataset.queueDrop !== undefined && id) {
        dropListDrag()
        event.preventDefault()
        const many = pickedWith(what).filter((row) => !row.closest('[data-task-row]')).map((row) => row.dataset.id!)
        void enqueue(many.length ? many : [id])
      } else if (side) {
        // Where the card was let go, read first, while the page is still as last drawn: read after the drag lets go
        // of the page, it worked out every element's style again in the middle of the drop.
        const card = document.querySelector('[data-split-card]')?.getBoundingClientRect()
        dropListDrag()
        event.preventDefault()
        swallowClick()
        landing = card ? { rect: card, at: performance.now() } : null
        // The new pane is made a frame after the drop, not inside the mouse-up: the drop's own
        // clearing (the card, the zones, the drag's styles) is drawn first and the page is laid out
        // once for the pane, where doing both in one go laid it out about eight times over.
        const at = side.at
        requestAnimationFrame(() => dropRef.current.onDrop(what, at))
      } else if (what.tab) {
        // A tab let go where nothing takes it: it glides back to where it was, and nothing changes.
        event.preventDefault()
        swallowClick()
        chime('stay')
        return glideHome()
      } else {
        // Anything else carried and let go where nothing takes it (back in its own place, a mind changed): put back as
        // it was, never opened by the click the let-go makes (the owner, 29 Nov: "why does changing my mind and placing
        // it back down open it?").
        event.preventDefault()
        swallowClick()
        chime('stay')
        return putBack()
      }
      if (back) return putBack()
      if (place) return settleIn(spot ?? null)
      reset()
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      // A list's own drag put back with Esc: the press is over, so moving on while still held starts nothing here.
      if (!active) return void ((down = null), closeWell())
      event.preventDefault()
      event.stopPropagation()
      swallowRelease()
      dropListDrag()
      chime('stay')
      // A tab glides back to its place; the press still held carries nothing more (onMove waits on the glide, then `down` is gone).
      if (down?.source.carried.tab) return glideHome()
      putBack()
    }
    // Links and pictures would start the browser's own drag instead.
    const onDragStart = (event: DragEvent): void => void (down && event.preventDefault())
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerup', onUp, true)
    window.addEventListener('pointercancel', reset, true)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('dragstart', onDragStart, true)
    // The window losing the keys mid-carry (another app, or a window of this one, taking focus) puts the places away
    // but keeps the press: the button is still held, so the carry goes on and the places come back at the edge. Ending
    // it there left a task carried to the right edge with no places at all, until it was picked up again.
    window.addEventListener('blur', hide)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerup', onUp, true)
      window.removeEventListener('pointercancel', reset, true)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('dragstart', onDragStart, true)
      window.removeEventListener('blur', hide)
      offFold()
      offAnchor()
      offScale()
      letGo()
      delete document.documentElement.dataset.splitDrag
      delete document.documentElement.dataset.splitRoom
      delete document.documentElement.dataset.splitPin
      delete document.documentElement.dataset.binOpen
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Resting in a strip, the card stays inside it.
  const strip = zones.find((zone) => zone.key === hot && zone.width <= NARROW)
  const kind = carried?.kind ? CAPTURE_TYPES.find((one) => one.id === carried.kind) : undefined
  return createPortal(
    <>
    <AnimatePresence>
      {well && <BinWell key="bin-well" at={well} armed={armed} lift={binLift} clap={clap} dip={dip} />}
    </AnimatePresence>
    <AnimatePresence>
      {carried && (
        <motion.div
          key="split-drop"
          data-split-drop=""
          // Never faded itself: each part in it fades on its own (the cards, the places, the carried card), so the
          // places' frost has nothing fading round it and blurs from the first frame (lib/frost-guard.ts).
          className="pointer-events-none fixed inset-0 z-[80]"
        >
          <AnimatePresence>
            {takeBox && <PlaceBox key="take" attrs={{ 'data-pane-take-box': '' }} box={takeBox} label="Open here" icon={<AppWindow />} />}
          </AnimatePresence>
          {/* One place offered at a time: with the hand over a pane's middle, its “Open here” is the place, and the edges'
              cards step aside until the hand leaves it. Both stood over the pane at once, “Open on the left” over its rows
              inside “Open here”'s edge (the owner, 17 Dec: "very weird sequence of events"). */}
          <AnimatePresence>
            {!takeBox && zones.map((zone) => (
              <ZoneBox key={zone.key} zone={zone} hot={hot === zone.key} lean={zone.side === 'between' ? undefined : leanS[zone.side]} grow={zone.side === 'between' ? undefined : growS[zone.side]} />
            ))}
          </AnimatePresence>
          {/* Put away while the tab itself is in the hand, over its row (liftUp). */}
          <motion.div className="absolute top-0 left-0" style={{ x: card.x, y: card.y, scale: cardScale, rotate: cardTilt, translateX: cardFrom, translateY: '-50%', maxWidth: strip ? strip.width - 16 : undefined, opacity: inRow ? 0 : cardSeen }}
            exit={{ opacity: 0, transition: { duration: 0.1, ease: [0.42, 0, 0.58, 1] as const } }}>
            <CarriedCard attrs={{ 'data-split-card': '' }} row={rowFace} words={said ?? null} tint="var(--tt-color-text-brown)" className={strip ? 'w-full max-w-full' : undefined} title={carried.title} icon={kind ? <kind.icon className="size-3.5 shrink-0" style={{ color: kind.tint }} /> : <Columns2 className="size-3.5 shrink-0 opacity-70" />} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>,
    document.body
  )
}

/** The well wholly open, its shadow clear of the clip. */
const OPEN = 'inset(-24px -24px -24px -24px round 10px)'

/** Where the Bin's well stands: its left edge, its width and its middle's height in the window, and how far in from its left the Bin's own icon is, which it grows out of. */
type Well = { left: number; width: number; mid: number; from: number }

/**
 * The Bin while something it takes is carried: a well with its name, grown out of the Bin's icon at the sidebar's foot
 * and standing over it (what it stands over fades out under it, main.css `data-bin-open`). 2.75rem tall and as wide as
 * the foot: a row of the sidebar the hand finds without aiming, one size whatever it says, so nothing in it moves under
 * the hand. Nothing is laid behind the icon: the well is the app's floating
 * card (popover paper, a hairline, the lifted shadow) with the dashed inner edge every place to let go has (ZoneBox,
 * carry.tsx DropWell). Its lid lifts with the hand's nearness, on a spring. With the hand on it its edge firms, its
 * icon and words take the Bin's red and it says what letting go does. Drawn under the carried card and its paper (the
 * carry's layer is z 80, the well 79): drawn over them, the card tucked behind its lip was cut in half (the owner, 19 Dec).
 * It grows out of the foot's own Bin button, its edge opening from that icon (a clip, never a fade of one row through
 * another), while the foot fades under it; going, it closes back onto the icon before the foot comes back (main.css
 * `data-bin-open`). It takes no clicks: the carry reads its box (`wellBox`).
 */
function BinWell({ at, armed, lift, clap, dip }: { at: Well; armed: boolean; lift: MotionValue<number>; clap: MotionValue<number>; dip: MotionValue<number> }): React.JSX.Element {
  // Motion off, or the Mac's Reduce motion: it fades in and out where it stands, and nothing in it travels.
  const plain = still()
  // The lid: lifted by the hand's nearness, and clapped a little past shut on what was let go (main.css reads --bin-t).
  const lid = useTransform(() => lift.get() + clap.get())
  const mouth = useTransform(lid, (t) => 1 + Math.max(0, Math.min(1, t)) * 0.15)
  const lean = useTransform(lift, (t) => 1 + t * 0.03)
  // Shut: only the Bin's own icon of it shows, where the foot draws it (`from`); open: all of it, its shadow too.
  const shut = `inset(0px ${Math.max(0, at.width - at.from - 14)}px 0px ${Math.max(0, at.from - 14)}px round 10px)`
  return (
    <div data-bin-well="" data-armed={armed ? '' : undefined} aria-hidden className="pointer-events-none fixed z-[79] -translate-y-1/2" style={{ left: at.left, top: at.mid, width: at.width }}>
      <motion.div
        initial={plain ? { opacity: 0 } : { opacity: 0, clipPath: shut }} animate={plain ? { opacity: 1 } : { opacity: 1, clipPath: OPEN }}
        exit={plain ? { opacity: 0, transition: { duration: 0.15, ease: EASE } } : { clipPath: shut, opacity: 0, transition: { clipPath: { duration: 0.15, ease: EASE }, opacity: { duration: 0.06, delay: 0.1, ease: 'linear' } } }}
        transition={plain ? { duration: 0.15, ease: EASE } : { clipPath: { duration: 0.15, ease: EASE }, opacity: { duration: 0.05, ease: 'linear' } }}>
        <motion.div data-bin-face=""
          // The carried card's own paper (carry.tsx CARD), taller and rounder; its ink is quiet, and the Bin's red only with the hand on it.
          className="relative flex h-11 min-h-[44px] items-center gap-1.5 rounded-[16px] bg-popover pr-4 pl-3 font-medium text-control shadow-(--mf-shadow-lift) ring-1 ring-foreground/10 transition-colors duration-150"
          style={{ y: dip, scale: lean, transformOrigin: `${at.from}px 50%`, color: armed ? 'var(--tt-color-text-red)' : 'var(--mf-muted-strong)', '--bin-t': lid } as unknown as MotionStyle}>
          <span aria-hidden className={cn('pointer-events-none absolute inset-1 rounded-[12px] border border-dashed transition-colors duration-150', armed ? 'border-foreground/45' : 'border-foreground/20')} />
          <motion.span data-bin-mouth="" className="relative flex size-6 shrink-0 items-center justify-center" style={{ scale: mouth }}><PlaceIcon place={binPlace()} /></motion.span>
          {/* Its words change in place, one fading into the other: the well itself never resizes. */}
          <span data-bin-words="" className="relative grid min-w-0 flex-1 items-center justify-items-start overflow-hidden whitespace-nowrap">
            {(['bin', 'on'] as const).map((one) => (
              <span key={one} data-bin-word={one} className={cn('max-w-full truncate [grid-area:1/1] transition-opacity duration-150', (one === 'on') !== armed && 'opacity-0')}>{one === 'on' ? 'Move to the Bin' : 'Bin'}</span>
            ))}
          </span>
        </motion.div>
      </motion.div>
    </div>
  )
}

/**
 * A pane's page, or a half of one, outlined where letting go opens what is carried: a dashed edge in the accent, a
 * faint wash of it, and its words in a pill near its top ("Open here", "Open on the right").
 */
function PlaceBox({ box, label, icon, attrs }: { box: { left: number; top: number; width: number; height: number }; label: string; icon: React.ReactNode; attrs: Record<string, string> }): React.JSX.Element {
  return (
    <motion.div {...attrs} aria-label={label} className="absolute flex items-start justify-center pt-10"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.08, ease: [0.42, 0, 0.58, 1] as const } }}
      transition={{ duration: 0.22, ease: [0.42, 0, 0.58, 1] as const }}>
      <span aria-hidden className="absolute inset-2 rounded-[15px] border-2 border-dashed border-[var(--tt-brand-color-400)] bg-[color-mix(in_oklab,var(--tt-brand-color-400)_6%,transparent)]" />
      <span className="relative flex shrink-0 items-center gap-2 rounded-full border bg-popover px-3.5 py-2 font-medium text-control text-foreground shadow-(--mf-panel-shadow) [&_svg]:size-4 [&_svg]:text-[var(--tt-brand-color-400)]">
        {icon}{label}
      </span>
    </motion.div>
  )
}

function ZoneBox({ zone, hot, lean, grow }: { zone: Zone; hot: boolean; lean?: MotionValue<number>; grow?: MotionValue<number> }): React.JSX.Element {
  // No limit on panes: a drop always adds one where it lands.
  const label = zone.side === 'between' ? 'Open between' : `Open on the ${zone.side}`
  // A narrow card beside a list's own drag: its words break evenly, clear of the dashed edge.
  const narrow = zone.width <= NARROW
  return (
    <motion.div
      data-split-zone={zone.side}
      data-hot={hot ? '' : undefined}
      aria-label={label}
      // Dia's card: frosted glass over the page, a dashed edge just inside it, its words shimmering as the loader's do until
      // it is the place (the owner, 30 Nov); the edge takes the accent then and the words stand still. The glass is the
      // app's one frost (main.css .mf-frost), thinner here so the rows read through it.
      className="mf-zone-glass mf-frost absolute flex flex-col items-center justify-center gap-2.5 rounded-[22px] border text-foreground shadow-[0_24px_60px_-24px_color-mix(in_oklab,var(--mf-shadow-ink)_50%,transparent)]"
      style={{ '--mf-frost-fill': '52%', '--mf-frost-blur': '22px', '--mf-frost-saturate': '1.5', left: zone.left, top: zone.top, width: zone.width, height: zone.height, x: lean, scale: grow, transformOrigin: zone.side === 'left' ? 'left center' : zone.side === 'right' ? 'right center' : 'center' } as unknown as MotionStyle}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1, ease: [0.42, 0, 0.58, 1] as const } }}
      transition={{ duration: 0.24, ease: [0.42, 0, 0.58, 1] as const }}
    >
      <span aria-hidden className={`pointer-events-none absolute inset-2 rounded-[15px] border-2 border-dashed transition-colors duration-150 ${hot ? 'border-[var(--tt-brand-color-400)]' : 'border-foreground/20'}`} />
      <span className={`relative flex items-center justify-center transition-colors duration-150 [&_svg]:size-5 ${hot ? 'text-[var(--tt-brand-color-400)]' : 'text-muted-foreground'}`}><SplitMark side={zone.side} /></span>
      <span className={`relative text-center font-medium text-control transition-colors duration-150 ${narrow ? 'max-w-16 leading-tight text-balance' : 'px-2'} ${hot ? 'text-foreground' : 'text-muted-foreground'}`}>{hot ? label : <span className="mf-shimmer mf-shimmer-strong" data-text={label}>{label}</span>}</span>
    </motion.div>
  )
}

/** Two panes side by side, the half that would be new filled in. */
function SplitMark({ side }: { side: Side }): React.JSX.Element {
  if (side === 'between') {
    return (
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden>
        <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
        <rect x="5.6" y="3.6" width="4.8" height="8.8" rx="1" fill="currentColor" stroke="none" opacity="0.55" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden>
      <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
      <path d="M8 2.5v11" />
      <rect x={side === 'left' ? 2.6 : 8.6} y="3.6" width="4.8" height="8.8" rx="1" fill="currentColor" stroke="none" opacity="0.55" />
    </svg>
  )
}
