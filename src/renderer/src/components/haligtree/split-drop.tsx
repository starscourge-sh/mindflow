import { useEffect, useRef, useState } from 'react'
import { gatherTag, keepIn, type FolderKind } from '@/lib/folders'
import { liveNow } from '@/lib/haligtree'
import { moveToProject } from '@/lib/projects'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, cancelFrame, frame as motionFrame, motion, useMotionValue, useFollowValue, useTransform, type MotionStyle, type MotionValue } from 'motion/react'
import { AppWindow, Columns2 } from 'lucide-react'

import { chime, click, crumple as crumpleSound } from '@/lib/sound'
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
import { EXITS, toWriting } from '@/lib/capture-links'
import { CarriedCard, FADE_PX, GRIP_IN, groundOf, swallowClick, swallowRelease, titleOf } from './carry'
import type { Held } from '@/components/paper-crumple-flight'
import { SECTIONS } from './places'
import { TAB_AIR, gapIn, setCarry } from './tab-row'
import { cardBox, setLand, takenElsewhere } from './sortable'
import { rowOf } from './row-card'
import '@/lib/carry-cursor'

/**
 * Whether what is carried is in a folder, from what the lists last read (lib/folders.ts `useCaptureFolderOf`): over Writing's
 * top, a gem in no folder was told “Take out of its folder”, and letting go said “Already in no folder” (the owner, 17
 * Dec: "very weird sequence of events"). Not read yet, it counts as in one, as before.
 */
const inAFolder = (source?: { node: HTMLElement; carried: { open?: string } }): boolean => {
  const [, id] = source?.carried.open ? [source.carried.open.slice(0, source.carried.open.indexOf(':')), source.carried.open.slice(source.carried.open.indexOf(':') + 1)] : [source?.node.dataset.type, source?.node.dataset.id]
  // Every note (a gem and a question too) lives in captures: one map for all (kept things, 19 Dec).
  const of = liveNow<Record<string, string>>('folders:of:captures')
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
 * The Bin, at the sidebar's foot (BinOrbit, below): the moment something it takes is picked up, a plain bin icon stands
 * centred in the foot with a faint red haze round it, its orbit: half a circle standing on the sidebar's bottom edge,
 * a little narrower than the sidebar. The
 * haze reddens as the hand nears; across its ring the row balls up into paper at once, under the hand, with one tap of
 * the trackpad; let go anywhere in the ring, the ball drops into the Bin and the Bin wiggles once to say it took it. The
 * Bin itself never answers the hand (the owner, 19 Dec: "why does the bin react in any way?").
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
const GLIDE_MS = 220
/**
 * The spring the card rides to a place it rests at (under a row of tabs), and back onto the hand as it leaves: a hair under
 * critically damped, settled in about a quarter of a second. Its speed is kept when its aim changes mid-way, so a hand
 * that turns round never meets a stop (it was an ease-out begun afresh at full speed on every change of course).
 */
const DOCK_K = 480
const DOCK_C = 2 * Math.sqrt(DOCK_K) * 0.92
/**
 * How wide the row's paper is, balled up all the way, whatever the row's width: a ball a hand closes round, as a row
 * crumpled by ⌫ is. Counted against the row it was a thin strip, and a sidebar-wide row balled up to a grey smudge
 * (the owner, 19 Dec: the orbit's shot, "are these apple/dia standards?").
 */
const BALL_PX = 64
/**
 * Across the orbit's ring the row balls up in this long, and opens out again leaving it: started the moment the hand
 * crosses, never a fold that follows the hand's nearness (the owner, 19 Dec: "crumbles slowly instead of instantly once
 * its within distance"), and long enough to be seen crumpling, a slow start and a firm finish as hands close on paper.
 * At 120 ms, mostly spent in its first frames, it read as one swap (the owner, 19 Dec: "its now transforming too abruptly").
 * Its start soft but never flat: a curve starting at no speed at all left the row standing still for its first frames
 * (0.003 of the way at 8 ms), read as a pause before it gave; this one is a twentieth of the way in its first frame.
 */
const CRUMPLE = { duration: 0.26, ease: [0.4, 0.25, 0.2, 1] as const }
/** Let go in the orbit, the ball drops into the Bin in one arc this long, and is gone. */
const FALL_MS = 220
/** Then the Bin says it took it: one wiggle on its base, played again on every drop. */
const WIGGLE = { duration: 0.46, times: [0, 0.2, 0.4, 0.6, 0.8, 1], ease: [0.3, 0.7, 0.3, 1] as const }
const WIGGLE_DEG = [0, -12, 10, -6, 3, 0]
/**
 * The orbit's sizes, from the design the owner approved (19 Dec, "great, this is it, implement"), drawn there for a 300px
 * orbit: the ring counted from 12px off the Bin's middle (the icon's own reach); the haze waking 220px out. The orbit is
 * a circle as wide as the sidebar, kept inside the sidebar's own box (the owner, 19 Dec: "why is it overflowing OUT of the
 * sidebar"), and the rest scale with it.
 */
const DESIGN_ORBIT = 300
const DESIGN_NEAR = 220
const ICON_REACH = 12
/** The least room the half circle keeps from each side of the sidebar (more past a rounded corner). */
const ORBIT_AIR = 10
/**
 * The Bin's own ground, which nothing in the sidebar takes from it: this far round its icon (past the icon's reach), and
 * everything below the sidebar's last row. A folder row inside the ring had the whole ring, and a page let go right over
 * the Bin went into the folder "History" (gestures, 19 Dec).
 */
const BIN_OWN = 28
/** The haze at the ring's edge, as the hand reaches it; whole inside. */
const EDGE_SEEN = 0.88
/**
 * While a sidebar place under the hand has it (a folder, Favorites, Writing), the orbit stands down to a soft shadow
 * round the Bin this wide, at this share of its strength (the owner, 19 Dec: "the bin atmosphere lessens dramatically to
 * cover just the immediate area around the bin pill almost like a shadow"); it grows back as the hand leaves the place.
 */
const SHADOW = 90
const SHADOW_SEEN = 0.55
const STAND_DOWN = { duration: 0.22, ease: EASE }
/** From the landing, the Bin and its haze settle out this slowly, easing in so its wiggle is seen first: seen going, never simply gone. */
const SETTLE = { duration: 0.5, ease: [0.55, 0, 0.75, 0.6] as const }
/** The Bin, as the sidebar's foot draws it (places.tsx). Asked for as it is drawn, never as this file loads: the two files reach each other. */
const binPlace = (): (typeof SECTIONS)[number] => SECTIONS.find((one) => one.id === 'discarded')!

/** How long a carried thing rests on a folded folder before it springs open (Finder's spring-loaded folders). */
const SPRING_MS = 700

/** Whether a sidebar place takes what is carried: Pinned takes a note (never a task or a list's row), the Queue anything but a task. */
/** What carried things can go to the Bin, as the Bin's one way takes them (lib/to-bin.ts): a row of any list, or a note,
 * gem, page or task carried by what it opens; never a tab, a book or a place. */
const BINNABLE = ['task', 'capture', 'goal', 'deck', 'card']
/** A question carried by what it opens (`question:` names Questions' page) is the note it is. */
const asNote = (type: string): string => (type === 'question' ? 'capture' : type)
const binRefOf = (carried: Carried, node: HTMLElement | undefined): { type: string; id: string } | null => {
  if (carried.tab) return null
  if (carried.row) {
    const type = carried.kind === 'task' || node?.closest('[data-task-row]') ? 'task' : asNote(node?.dataset.type ?? '')
    return type && BINNABLE.includes(type) ? { type, id: carried.row.id } : null
  }
  const at = carried.open?.indexOf(':') ?? -1
  const type = asNote(at > 0 ? carried.open!.slice(0, at) : '')
  return BINNABLE.includes(type) ? { type, id: carried.open!.slice(at + 1) } : null
}

/**
 * What carried things can go in Favorites, as their menus' “Add to Favorites” has it: a page, note, gem or question,
 * from any list or by what it opens (every one a note, kept things). Never a note still in the Inbox (the owner, 19 Dec:
 * "cannot be an inbox and a favourite"): Favorites does not light for it, and letting go there keeps nothing.
 */
const PINNABLE = ['capture']
const pinRefOf = (carried: Carried, node: HTMLElement | undefined): { type: string; id: string } | null => {
  const ref = binRefOf({ ...carried, tab: undefined }, node)
  if (!ref || !PINNABLE.includes(ref.type)) return null
  return node?.closest('[data-row]')?.hasAttribute('data-inbox') || (ref.type === 'capture' && rowOf(ref.id)?.inbox) ? null : ref
}

/**
 * The row a carried thing was taken from, drawn as itself in the hand (carry.tsx RowFace) and left as a quiet empty slot
 * in its list (main.css `data-carried-from`): a list's row, a row of the sidebar. A tab, a link in a note, a card on Home or several picked are carried as the card.
 */
const rowOfSource = (source: { node: HTMLElement; carried: Carried; many?: number }): HTMLElement | null =>
  source.carried.tab || source.many || source.node.closest('.ProseMirror') ? null : source.node.closest<HTMLElement>('[data-row][data-id], [data-side-thing]') ?? (source.node.closest('aside') ? source.node : null)

/** Kinds that are opened, never kept: a person, a character, a work, a tag. Carried from a link, only a pane or a row of tabs takes one. */
const OPENS_ONLY = ['person', 'character', 'work', 'tag']

const takes = (place: HTMLElement, carried: Carried, node: HTMLElement | undefined): boolean => {
  if (place.dataset.binDrop !== undefined) return !!binRefOf(carried, node)
  // The open space of the sidebar's Writing panel (home.tsx, headless) takes a note carried in from a page too, lit and
  // saying "Write it out": it is one of the Inbox's ways out (the owner, 19 Dec: "why is the writing pane no longer
  // indicating that you can just drop the note into writing as one of the resolution shortcuts?"). Near the foot the
  // Bin's ring has it instead (`queueAt`), so a row on its way to the Bin is never kept in Writing short of it.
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
  if (place.dataset.writingDrop !== undefined) return EXITS.find((one) => one.status === 'writing')!.label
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
  // The Bin's orbit: where it stands while something the Bin takes is carried (null: nothing is).
  const [orbitAt, setOrbitAt] = useState<Orbit | null>(null)
  // The sidebar while the row in the hand is over it: what letting go does is said inside it, under the row.
  const [sideUnder, setSideUnder] = useState<HTMLElement | null>(null)
  // How near the Bin the hand is (0 past the haze's reach, rising to the ring's edge, 1 inside): the Bin and its haze are
  // seen only this much, so far off the foot is as it always is (the owner, 19 Dec: "bin should only appear when i am
  // about this close"). The haze's strength (none far off, EDGE_SEEN at the ring, 1 inside it), the ring's edge (shown
  // only inside), how excited the motes are (0 at the ring, 1 right over the Bin, where they stay), and how far the orbit
  // has stood down to its shadow for a sidebar place that has the hand (0 not at all, 1 a shadow).
  const near = useMotionValue(0)
  const standDown = useMotionValue(0)
  const glow = useMotionValue(0)
  const ring = useMotionValue(0)
  const excite = useMotionValue(0)
  // The Bin's one answer: a wiggle once something has landed in it, never anything while the hand is over it.
  const wig = useMotionValue(0)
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
  // How balled up the row in hand is: 0 itself, 1 a ball of paper. It runs 0 to 1 in CRUMPLE as the hand crosses the
  // orbit's ring, and back leaving it; put back, it runs to 0 as the row goes home.
  const crumple = useMotionValue(0)
  // 1 while the row has no paper of its own (Motion off, or the stage busy): it balls up as the drawn ball (PaperBall).
  const sheetless = useMotionValue(1)
  const drawnBall = useTransform(() => crumple.get() * sheetless.get())
  // The drawn ball dropping into the Bin: 0 in the hand, 1 in.
  const ballIn = useMotionValue(0)
  // Out of sight while its paper stands in its place, and back the moment the paper is flat. As the drawn ball it shrinks
  // into the ball at the point it was taken by, as the ball grows out of it.
  const cardShow = useMotionValue(1)
  const cardScale = useTransform(drawnBall, (t) => 1 - 0.92 * t)
  const cardTurn = useTransform(drawnBall, (t) => 8 * t)
  // Let go in the orbit, it is in the Bin: out of sight until the next carry, its exit included.
  const cardIn = useMotionValue(0)
  // How wide the row in the hand is drawn: as wide as a row of the place under the hand, the sidebar's over the sidebar
  // and its own list's over the list, gliding from one to the other (the owner, 19 Dec: "please, i have complained about
  // this before, the width of the item needs to correspond to where its about to be dropped").
  const faceW = useMotionValue(0)
  // Lifted and a little turned as picked up, lying flat by the Bin's ring: drawn in as the hand nears, so it crosses the
  // ring lying as its paper lies, and the paper takes over with nothing turning.
  // Lying on a place in the sidebar it lies flat too, exactly on that place's row: lifted and turned there it stood a few
  // pixels past the folder's line on both sides (the lead's frames, 19 Dec: "starts about 7px left of the folder's line").
  const lie = useMotionValue(1)
  const tilt = useTransform(() => Math.min(1 - near.get(), lie.get()))
  const cardSeen = useTransform(() => cardShow.get() * (1 - drawnBall.get()) * (1 - cardIn.get()))
  const ballSeen = useTransform(() => drawnBall.get() * (1 - ballIn.get()))
  const ballScale = useTransform(() => (0.3 + 0.7 * drawnBall.get()) * (1 - 0.45 * ballIn.get()))
  const ballTurn = useTransform(() => -30 * (1 - drawnBall.get()) + 40 * ballIn.get())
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
    // moves with the pointer, never a frame behind. When it changes all at once (it rides under a row of tabs, or leaves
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
    // Its picture is being taken: the row waits to leave its slot until it is.
    let pending = false
    // The row taken, an empty slot in its list while it is in the hand.
    let taken: HTMLElement | null = null
    // The row's own width (inside the window), the width it is gliding to, and the sidebar's box while it shows.
    let rowW = 0
    let wantW = 0
    // Lying flat on a place (0) or lifted on the hand (1), as `lie` is gliding to.
    let lieTo = 1
    // The sidebar the words are said in, as last set.
    let underAt: HTMLElement | null = null
    const sayIn = (side: HTMLElement | null): void => void (side !== underAt && ((underAt = side), setSideUnder(side)))
    let sideBox: DOMRect | null = null
    /** The sidebar, while it shows as a column (not folded to its icons). */
    const sideNow = (): DOMRect | null => {
      const one = document.querySelector<HTMLElement>('aside')
      return one && one.offsetWidth > 64 ? one.getBoundingClientRect() : null
    }
    /** How wide a row `wide` across is drawn over the sidebar's rows: the width it is in the Bin's ring, and its paper's. */
    const sideWidth = (wide: number, side: DOMRect): number => Math.round(Math.min(wide, side.width - 16))
    /**
     * The row in the hand as wide as a row where the hand is, and standing where that row starts: a place in the sidebar
     * (its own left edge and width), the sidebar's rows, or its own list (on the hand). Over the sidebar it never hangs
     * over the list beside it, whichever side of the sidebar the hand is on (the owner, 19 Dec: "the width of the item
     * needs to correspond to where its about to be dropped"). Balled up in the Bin's ring, and while it opens out again,
     * it keeps the ring's width, the width its paper was taken at, so the paper opens out into exactly the row in the
     * hand; then it glides to the place under the hand. Returns where its near end stands: `onHand`, where the hand alone puts it, off the sidebar.
     */
    const fitFace = (px: number, queue: HTMLElement | null, onHand: number): number => {
      if (!rowW) return onHand
      const overSide = !!sideBox && px >= sideBox.left && px <= sideBox.right
      const folded = !!sideBox && (inRing || crumple.get() > 0)
      // Only a row carried in from a page is kept to the sidebar's rows: one carried from the sidebar is already as wide as
      // them, and rides on the hand where it was taken (gestures: a page carried about among the loose pages).
      const fromPage = !!down?.sideLeft
      const lit = overSide && !folded && queue && queue.dataset.binDrop === undefined ? queue.getBoundingClientRect() : null
      const place = lit && lit.left >= sideBox!.left && lit.right <= sideBox!.right ? lit : null
      // Taken in the sidebar it rides on the hand where it was taken, and ends inside the sidebar, cut short as the hand
      // goes right: on the hand alone it ran 30px past the sidebar over the page (the lead's frames, 19 Dec, a folder's
      // note carried onto the folder). Its end then answers the hand itself, in the same frame, as the hand does.
      const room = !fromPage && overSide && !folded ? Math.max(GRIP_IN * 4, Math.round(sideBox!.right - 8 - onHand)) : Infinity
      const fits = folded ? sideWidth(rowW, sideBox!) : overSide ? Math.round(Math.min(rowW, place?.width ?? Infinity, sideBox!.width - 16)) : rowW
      const want = Math.min(fits, room)
      if (Math.abs(want - wantW) >= 1) {
        wantW = want
        if (quiet || room < fits) faceW.jump(want)
        else animate(faceW, want, { duration: 0.2, ease: EASE })
      }
      // Over the sidebar the words stay said under the row, in the ring and while the paper opens out too: switched beside
      // it while folded, they jumped from beside the row to under it the moment the paper lay flat (gestures, 19 Dec: the
      // card's middle 74px in one step).
      sayIn(overSide ? document.querySelector<HTMLElement>('aside') : null)
      const flat = fromPage && !!place ? 0 : 1
      if (flat !== lieTo) {
        lieTo = flat
        if (quiet) lie.jump(flat)
        else animate(lie, flat, { duration: 0.2, ease: EASE })
      }
      return fromPage && (folded || overSide) ? (place ? place.left : sideBox!.left + 8) : onHand
    }
    // The pointer, last seen: the paper balls up on the hand.
    let hand = { x: 0, y: 0 }
    let paperFrame = false
    /**
     * The paper where the card is drawn, as balled up as `crumple` says, the card itself out of sight while it shows.
     * Balled up, its middle is the hand, anywhere in the ring: nothing pulls it toward the Bin or a corner (the owner,
     * 19 Dec: "its pulled to the bottom left ... when the whole bin item should be the area available"). Drawn once a
     * frame, however many of the hand and the crumple moved in it: in the same frame as the crumple's step, in Motion's
     * own frame (its render step), never a frame after it, which left the row standing whole for two frames after it
     * crossed the ring (keep-walk, out-t18: steps 0, 0, 0.02).
     */
    const drawPaper = (): void => void (paper && !paperFrame && ((paperFrame = true), motionFrame.render(paintPaper)))
    const paintPaper = (): void => {
      paperFrame = false
      if (!paper) return
      const el = document.querySelector<HTMLElement>('[data-split-card]')
      const folded = el && carryOn ? crumple.get() : 0
      if (!el || folded <= 0) return void (paper.at(0, 0, 0, 0, 1), cardShow.set(1))
      // As wide as the row in the hand is drawn (its words beside it are not the row).
      const w = faceW.get() || el.offsetWidth
      // Flat, it lies where the card is (its near end on the hand, its middle half a row along); balled up, on the hand.
      const flat = { x: card.x.get() + w / 2, y: card.y.get() }
      // Never see-through: the row in hand is whole at every step (the owner, 19 Dec: "i hate that the item loses opacity").
      paper.at(folded, flat.x + (hand.x - flat.x) * folded, flat.y + (hand.y - flat.y) * folded, w, 1, BALL_PX)
      cardShow.set(0)
    }
    // Whether the card is out and the paper may show: from `begin` until the carry is put away, its glide home included.
    let carryOn = false
    const offCrumple = crumple.on('change', drawPaper)
    const dropPaper = (): void => {
      cancelFrame(paintPaper)
      paperFrame = false
      shot = 0
      pending = false
      paper?.clear()
      paper = null
      sheetless.jump(1)
      cardShow.set(1)
      crumple.jump(0)
      ballIn.jump(0)
    }
    /** The row's picture, taken as it is first moved (it stands whole in its list then), for its paper. */
    const askPaper = (row: HTMLElement): void => {
      if (still() || !window.api.pictureOfRect) return
      const box = row.getBoundingClientRect()
      if (box.width < 40 || box.height < 12 || box.bottom < 0 || box.top > window.innerHeight) return
      const ask = (shot = carryNo)
      pending = true
      // Cut to the width the row is drawn in the Bin's ring (the sidebar's rows), from its near end, as the row in the hand
      // is cut there, and on the row's own ground: the paper is then the very row in the hand, and it balls up from it and
      // opens out into it with nothing changing at the swap. Taken whole, a row the Inbox's width was squeezed into the
      // sidebar's: a strip a quarter of the row's height, which the row jumped to as it crossed the ring and back from as
      // it left (the owner, 19 Dec: "going from cumbled back to item is glitchy").
      const side = sideNow()
      const cut = { width: side ? sideWidth(Math.min(box.width, window.innerWidth - 32), side) : box.width, ground: groundOf(row), fade: FADE_PX }
      void Promise.all([window.api.pictureOfRect({ x: box.left, y: box.top, width: box.width, height: box.height }), import('@/components/paper-crumple-flight')])
        .then(([png, made]) => (png && shot === ask ? made.heldSheet({ left: box.left, top: box.top, width: box.width, height: box.height }, png, cut) : null))
        .then((held) => {
          if (!held) return
          if (shot !== ask || paper) return held.clear()
          paper = held
          sheetless.set(0)
          drawPaper()
        }, () => undefined)
        // The row leaves its slot only once its picture is taken: emptied first, the paper wore the empty slot.
        .finally(() => {
          if (shot !== ask) return
          pending = false
          if (carryOn) emptyFrom()
        })
    }
    const emptyFrom = (): void => void (taken && (taken.dataset.carriedFrom = ''))
    const letGo = (): void => {
      carryOn = false
      if (taken) delete taken.dataset.carriedFrom
      taken = null
      setRowFace(null)
      dropPaper()
    }
    // The Bin's orbit, while something the Bin takes is in hand: its circle's middle (on the sidebar's bottom edge), how
    // wide it is, where the Bin stands in it, and the Bin's own button at the foot, which stands for it as a place
    // (`queueAt`).
    let orbit: Orbit | null = null
    /** How far the hand is from the Bin's icon, from the icon's own reach out (0 on it): its own ground, and the motes. */
    const offBin = (px: number, py: number): number => (orbit ? Math.max(0, Math.hypot(px - orbit.bin.x, py - orbit.bin.y) - ICON_REACH) : Infinity)
    /** How far the hand is from the circle's middle, counted as the ring is (`ringOf`): the ring and the haze's reach. */
    const offMiddle = (px: number, py: number): number => (orbit ? Math.max(0, Math.hypot(px - orbit.x, py - orbit.y) - ICON_REACH) : Infinity)
    /** The ring, as far from the middle as `offMiddle` counts: inside it, letting go puts the thing in the Bin. */
    const ringOf = (at: Orbit): number => at.size / 2 - ICON_REACH
    /** How far out the haze starts to redden. */
    const nearOf = (at: Orbit): number => (DESIGN_NEAR * at.size) / DESIGN_ORBIT
    /** Inside the ring, and inside the sidebar: the orbit is drawn only within the sidebar's box, and it takes only there. */
    const inRingAt = (px: number, py: number): boolean => !!orbit && px >= orbit.box.left && px <= orbit.box.right && py >= orbit.box.top && offMiddle(px, py) <= ringOf(orbit)
    /** Whether the hand was in the ring at the last move: crossing it balls the row up, or opens it out. */
    let inRing = false
    /** The Bin has the hand (it is in the ring): the split's cards take nothing then. */
    let binWins = false
    /** A sidebar place has the hand, and the orbit has stood down to its shadow round the Bin. */
    let standingDown = false
    /** Something the Bin takes is in hand: the Bin stands centred in the sidebar's foot with its orbit round it (BinOrbit). */
    const openOrbit = (): void => {
      if (orbit || !down || !binRefOf(down.source.carried, down.source.node)) return
      const bin = document.querySelector<HTMLElement>('[data-bin-drop]')
      const box = bin?.getBoundingClientRect()
      const foot = bin?.closest<HTMLElement>('[data-foot]')?.getBoundingClientRect()
      const side = bin?.closest('aside')?.getBoundingClientRect()
      if (!bin || !box?.width || !foot?.width || !side?.width) return
      // Motion as it is set now: the haze answers before the split has the carry (`begin` reads it again).
      quiet = still()
      near.jump(0)
      standingDown = false
      standDown.jump(0)
      glow.jump(0)
      ring.jump(0)
      excite.jump(0)
      wig.jump(0)
      // Half a circle standing on the sidebar's bottom edge: its middle on that edge, where the sidebar cuts it, and a
      // little narrower than the sidebar, so its arc comes down to the edge inside it, clear of the sides and of the
      // rounded corners, with the same room each side. As wide as the sidebar and centred on the Bin's row 30px up, its
      // sides were cut by the sidebar's edges and corners, a dome, not a cut circle (the owner, 20 Dec: "it should look
      // like a cut off circle not a cut off dome"). The Bin stands where it did, centred across the foot level with its
      // row, inside the half circle just over its middle; the ball falls there.
      const aside = bin.closest('aside')!
      const inner = { left: side.left + aside.clientLeft, top: side.top + aside.clientTop, right: side.left + aside.clientLeft + aside.clientWidth, bottom: side.top + aside.clientTop + aside.clientHeight }
      const corner = parseFloat(getComputedStyle(aside).borderBottomLeftRadius) || 0
      const air = Math.max(ORBIT_AIR, corner + ORBIT_AIR / 2)
      orbit = {
        x: (inner.left + inner.right) / 2,
        y: inner.bottom,
        size: Math.max(0, inner.right - inner.left - 2 * air),
        bin: { x: foot.left + foot.width / 2, y: box.top + box.height / 2 },
        place: bin,
        aside,
        box: inner,
      }
      setOrbitAt(orbit)
    }
    const closeOrbit = (): void => {
      delete document.documentElement.dataset.splitPin
      if (!orbit) return
      orbit = null
      inRing = false
      standingDown = false
      setOrbitAt(null)
      binWins = false
      delete document.documentElement.dataset.binOwns
      delete document.documentElement.dataset.binOpen
    }
    /**
     * The orbit's answer to the hand, on every move whoever has the carry: nothing far off, the Bin and its haze coming in within its near
     * reach of the ring, whole inside it with the ring's edge; the motes livelier the nearer the Bin inside it, and at
     * their liveliest right over it (the owner, 19 Dec: "once in orbit, can they get more excited until im directly
     * above, then it just stays excited"). The Bin's icon itself never changes.
     */
    const orbitHand = (px: number, py: number): void => {
      if (!orbit) return
      const off = offMiddle(px, py)
      const edge = ringOf(orbit)
      // A sidebar row under the hand that takes the thing has it, even inside the ring (`beatsBin`).
      const inSide = px >= orbit.box.left && px <= orbit.box.right
      const inside = inRingAt(px, py) && !beatsBin(placeAt(px, py), px, py)
      binWins = inside
      // While the Bin has the hand, the split's cards step back out of the way: one place on offer at a time.
      if (inside) document.documentElement.dataset.binOwns = ''
      else delete document.documentElement.dataset.binOwns
      const nearer = inRingAt(px, py) ? 1 : inSide ? Math.max(0, Math.min(1, 1 - (off - edge) / (nearOf(orbit) - edge))) : 0
      near.set(nearer)
      // The foot's own row (the book's name, the Bin's small icon and the two beside it) fades out under the Bin only once
      // the Bin is coming (main.css); far off the foot is as it always is.
      if (nearer > 0) document.documentElement.dataset.binOpen = ''
      else delete document.documentElement.dataset.binOpen
      glow.set(inside ? 1 : EDGE_SEEN * nearer)
      ring.set(inside ? 1 : 0)
      excite.set(inside ? Math.max(0, Math.min(1, 1 - offBin(px, py) / (edge - 4))) : 0)
    }
    /** While a sidebar place has the hand, the orbit stands down to its shadow; it grows back as the hand leaves it. */
    const standFor = (lit: HTMLElement | null): void => {
      const stand = !!orbit && !!lit && lit.dataset.binDrop === undefined && orbit.aside.contains(lit)
      if (stand === standingDown) return
      standingDown = stand
      if (quiet) standDown.jump(stand ? 1 : 0)
      else animate(standDown, stand ? 1 : 0, STAND_DOWN)
    }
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
      // Taken back from the orbit (Esc): the ball is the row again on its way home, and the orbit goes as it leaves.
      closeOrbit()
      const how = { duration: GLIDE_MS / 1000, ease: [0.22, 1, 0.36, 1] as const }
      // Balled up in the ring, it opens out again on its way home: never a ball sent back to the list. Flat, it widens back
      // to its own row's width on the way; balled up, it keeps the width its paper opens out into (`fitFace`).
      const run = [animate(card.x, at.left, how), animate(card.y, at.top + at.height / 2, how), animate(crumple, 0, CRUMPLE), ...(rowW && !crumple.get() ? [animate(faceW, rowW, how)] : [])]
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
      // riding under the row while the hand moves along it, the row in hand kept to the sidebar's rows while the hand
      // moves across them): only then does it ride there. Read for each way apart, so a card kept to a column across and
      // on the hand up and down rides only across, and never trails the hand up and down.
      const turnX = Math.abs(next.x - rel.x) > 2 && Math.abs(toX - aim.x) > 2
      const turnY = Math.abs(next.y - rel.y) > 2 && Math.abs(toY - aim.y) > 2
      if (atOnce || quiet) ride = null
      // From where it is drawn now, at the speed it has: caught half way, it turns round without a stop.
      else if (turnX || turnY) {
        const was = ride ?? { x: 0, y: 0, vx: 0, vy: 0, at: performance.now() }
        ride = { x: turnX ? card.x.get() - toX : was.x, y: turnY ? card.y.get() - toY : was.y, vx: was.vx, vy: was.vy, at: was.at }
      }
      rel = next
      aim = { x: toX, y: toY }
      if (frame) cancelAnimationFrame(frame)
      drawCard()
    }
    // The Queue's row in the sidebar, while the carried thing is over it: let go there, it joins the queue.
    // Pinned in the sidebar takes a note the same way (side-menu.tsx).
    let queued: HTMLElement | null = null
    // Rested on a folded folder, it springs open after a moment, as Finder's do, so what is carried can go further in.
    // Each folder sprung open folds away again once the hand leaves it, and every one still open when the carry ends,
    // let go in it or not: a drop leaves the sidebar's folders as they were (the owner, 19 Dec: "dont expand the folder
    // just because i dropped an item in it").
    let spring = 0
    let sprung: HTMLElement[] = []
    const foldBack = (keep: HTMLElement | null = null): void => {
      sprung = sprung.filter((fold) => {
        if (keep && fold.closest('[data-folder-group]')?.contains(keep)) return true
        if (fold.isConnected && fold.getAttribute('aria-expanded') === 'true') fold.click()
        return false
      })
    }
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
    const placeAt = (px: number, py: number): HTMLElement | null => {
      for (const one of document.elementsFromPoint(px, py)) {
        const place = one.closest<HTMLElement>('[data-bin-drop], [data-queue-drop], [data-side-drop], [data-folder-drop], [data-keep-drop], [data-project-drop], [data-writing-drop], [data-tab-row]')
        if (place) return place
      }
      return null
    }
    /**
     * Whether a sidebar place under the hand has it over the Bin's ring (the owner, 19 Dec: "a folder should win"): only
     * a place that names itself and keeps the thing (a folder's own row, Favorites, Writing's row, the Queue, a project),
     * and only outside the Bin's own ground. The open space of Writing's panel names nothing and runs down to the foot.
     */
    const beatsBin = (place: HTMLElement | null, px: number, py: number): boolean => {
      if (!place || !down || !orbit || place.dataset.binDrop !== undefined || place.dataset.sideTabTree !== undefined || place.dataset.tabRow) return false
      // A folder's open rows are its place elsewhere, but in the ring only the folder's own row is: the rows hanging under
      // a folder near the foot are where the Bin's ring lies.
      if (place.dataset.folderGroup !== undefined) return false
      // The Bin's own ground: round its icon, and below the sidebar's last row.
      if (offBin(px, py) <= BIN_OWN) return false
      const scroll = orbit.aside.querySelector('[data-side-scroll]')
      const end = Math.min(scroll?.getBoundingClientRect().bottom ?? Infinity, scroll?.lastElementChild?.getBoundingClientRect().bottom ?? Infinity)
      if (py > end) return false
      // Only a place that would keep it: a project keeps tasks, a folder no task, a folder of the other list nothing.
      const task = carriesTask(down.source)
      if ((place.dataset.projectDrop && place.dataset.projectDrop !== 'none' && !task) || (place.dataset.keepDrop && task) || wrongFolder(place, down.source.node)) return false
      return takes(place, down.source.carried, down.source.node)
    }
    const queueAt = (px: number, py: number): HTMLElement | null => {
      const place = placeAt(px, py)
      // While the orbit is up, the whole of it is the Bin: anywhere inside its ring, never only the small icon (the owner,
      // 19 Dec: "the whole bin item should be the area available"), unless a place of its own is under the hand. The
      // foot's own Bin button stands for it as the place.
      if (orbit && inRingAt(px, py) && !beatsBin(place, px, py)) return orbit.place
      return place ?? rowAt(px, py)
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
      foldBack()
      gapped = null
      setCarry({ from: null, width: 0, gap: null })
      unlift()
      delete document.documentElement.dataset.splitDrag
      delete document.documentElement.dataset.splitRoom
      setCarried(null)
      setSaid(undefined)
      setHot(null)
      // The Bin's orbit stays up while the thing is still in hand (the list's own drag has it), its haze still answering
      // the hand (`orbitHand`, on every move): only the row is itself again. The row the split emptied is whole again
      // too, since the list's own drag draws the row in the hand from that very row: left as an empty slot, the list
      // carried an empty box, and the row in hand was gone for the rest of the carry (the owner, 19 Dec: "dragging and
      // dropping breaks after the first drag and drop, the next one still drags, but you no longer get a floating
      // version of the item"). Taken up by the split again, `begin` empties it again.
      if (taken) delete taken.dataset.carriedFrom
      inRing = false
      crumple.jump(0)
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
      foldBack()
      gapped = null
      setCarry({ from: null, width: 0, gap: null })
      unlift()
      delete document.documentElement.dataset.splitDrag
      delete document.documentElement.dataset.splitRoom
      delete document.documentElement.dataset.splitPin
      setCarried(null)
      setSaid(undefined)
      setHot(null)
      wig.jump(0)
      inRing = false
      binWins = false
      delete document.documentElement.dataset.binOwns
      delete document.documentElement.dataset.sideOwns
      closeOrbit()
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
      // Inside the Bin's ring the hand is aiming at the Bin, never at the list's last rows: the list's foot edge lies in the
      // ring, and a hand resting there scrolled the sidebar on under it, so after an Undo the row came back 34px off where
      // it was (gestures, 19 Dec).
      if (inSidebar && !inRingAt(px, py)) scrollSide(px, py)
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
        foldBack(queue)
        if (fold) spring = window.setTimeout(() => void (fold.isConnected && (fold.click(), sprung.push(fold))), SPRING_MS)
        if (queued) (delete queued.dataset.queueHot, delete queued.dataset.folderNo)
        // A folder of the other list takes no note: it stays unlit, and says why on letting go.
        if (queue && wrongFolder(queue, down?.source.node)) queue.dataset.folderNo = ''
        // A tab carried says nothing until it lands: moving one is one act, one sound.
        // A light tap on the trackpad too, as a row coming over a new place in a list gives (lib/haptics.ts).
        // Crossing into the Bin's orbit is that tap too, once, on the way in (never on the way out): the ring is felt
        // (the owner, 19 Dec: "no haptics when you get close enough"). Mac only: lib/haptics.ts, main/haptic.ts. It is
        // heard as the paper crumpling (below), never a tick on top. The Bin itself is never lit: only the ring and the
        // paper answer the hand.
        else if (queue?.dataset.binDrop !== undefined) detent()
        else if (queue) (queue.dataset.queueHot = ''), down?.source.carried.tab || (click('tick'), detent())
        queued = queue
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
      // In the orbit's ring the row balls up from the moment it crosses, seen crumpling over CRUMPLE, and heard: the
      // recording of real paper, timed to it (lib/sound.ts `crumple`, which also keeps the Bin's own sound quiet when it
      // lands, so it is heard once). It opens out again the same way the moment the hand leaves the ring. The ball stays
      // under the hand wherever it is in the ring, and the card stays on the hand everywhere, at its own size.
      const inside = queue?.dataset.binDrop !== undefined
      if (inside !== inRing) {
        inRing = inside
        if (inside) crumpleSound(CRUMPLE.duration)
        if (quiet) crumple.jump(inside ? 1 : 0)
        else {
          const run = animate(crumple, inside ? 1 : 0, CRUMPLE)
          // Opened out, the row takes the width and place of where the hand is now (`fitFace` kept the ring's until then).
          if (!inside) void run.then(() => void (active && !inRing && crumple.get() === 0 && follow(hand.x, hand.y)))
        }
      }
      // Any place in the sidebar that has the hand stands the orbit down to its shadow round the Bin, inside the ring or
      // short of it: the hand over Writing a little above the ring lit Writing while the Bin's haze still glowed red across
      // the sidebar's foot, two places on offer at once (the owner, 19 Dec: "a folder should win, and if a folder looks
      // like its about to accept it ... the bin atmosphere lessens dramatically"). Only a place that lights: a folder that
      // turns it away (a Gems folder for a note) stood the orbit down unlit. And only while the Bin is coming in: far up
      // nothing of it shows to stand down, and a shrunk circle there was the one a hand coming down then met.
      standFor(queue?.dataset.queueHot !== undefined && near.get() > 0 ? queue : null)
      aimCard(fitFace(px, queue, toX), toY, px, py)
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
      const was = (over as Zone | null)?.key ?? null
      over = target
      if ((target?.key ?? null) !== was) {
        setHot(target?.key ?? null)
        // A firm tap as the hand comes onto a card, as the Bin's pull ends in one: the place is felt, not only heard.
        if (target) (click('tick'), still() || edgeTap())
      }
    }
    /**
     * Let go in the orbit: the ball drops into the Bin in one arc (FALL_MS) and is gone, and as it lands the Bin wiggles
     * once on its base to say it took it (the owner, 19 Dec: "the bin icon is still not confirming the deletion. maybe make
     * it wiggle"). The Bin and its haze stay for all of it, quietening (the ring's edge and the lively motes go as the hand
     * lets go), and only then settle out together over SETTLE, after which the foot is as it was. They went with the
     * carry, the haze as the ball left the hand and the Bin straight after its wiggle (the owner, 19 Dec: "the bin
     * disappears too quickly are drop"). A press cuts it short (onDown). `shut` is told as the ball lands (or at once,
     * with nothing to show): the Bin's sound and the notice wait for it (lib/to-bin.ts), so the thing is seen going in,
     * then said.
     */
    const dropIn = (shut: () => void): void => {
      const to = orbit
      // In the Bin: the row is not seen again, not even in the carry's last fade.
      cardIn.jump(1)
      if (!to || quiet) return (shut(), reset())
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
      delete document.documentElement.dataset.binOwns
      // Nothing is carried any more: the ring's edge and the lively motes go (BinOrbit's own 160ms); the Bin and its haze
      // stay to take it.
      ring.set(0)
      excite.set(0)
      const fall = { duration: FALL_MS / 1000, ease: [0.11, 0, 0.5, 0] as const }
      // The paper, or the drawn ball, falls from under the hand into the Bin, gathering speed as a thing that falls does.
      if (paper && crumple.get() > 0) paper.fall(to.bin.x, to.bin.y, FALL_MS, () => {})
      const run = [animate(x, to.bin.x, { duration: FALL_MS / 1000, ease: EASE }), animate(y, to.bin.y, fall), animate(ballIn, 1, fall)]
      let landed = false
      const land = (): void => void (landed || ((landed = true), shut()))
      backing = { stop: () => (run.forEach((one) => one.stop()), land()) }
      void run[2].then(() => {
        if (!backing) return
        land()
        // In: the Bin wiggles once, and from that moment it and its haze settle out together, slowly at first so the
        // wiggle is seen whole; then the foot is as it stands.
        const out = [animate(wig, WIGGLE_DEG, WIGGLE), animate(near, 0, SETTLE), animate(glow, 0, SETTLE)]
        run.push(...out)
        void Promise.all(out).then(() => {
          if (!backing) return
          backing = null
          reset()
        })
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
      aimCard(handX(px), py - grab.y, px, py, true)
      // Itself in the hand from the first frame, whatever the last carry was left at; already in the ring, it balls up now.
      inRing = false
      crumple.jump(0)
      ballIn.jump(0)
      cardIn.jump(0)
      for (const side of ['left', 'right'] as const) (leanS[side].jump(0), growS[side].jump(1))
      setZones(shown)
      // The row itself in the hand, an empty slot in its list (once its picture for the paper is taken).
      taken = rowOfSource(down.source)
      sideBox = taken ? sideNow() : null
      rowW = wantW = taken ? Math.min(taken.getBoundingClientRect().width, window.innerWidth - 32) : 0
      faceW.jump(rowW)
      lieTo = 1
      lie.jump(1)
      sayIn(null)
      setRowFace(taken)
      carryOn = true
      if (!pending) emptyFrom()
      setCarried(down.source.carried)
      setSaid(down.source.node.dataset.type === 'capture' ? null : undefined)
      follow(px, py)
      // Up with the pointer already in a place (a list against the page's edge): the card is simply at rest there.
      if (over) aimCard(aim.x, aim.y, px, py, true)
      // Timed, as the paper's steps are: a slow lift says whether it was this or the render after it (keep-walk reads it).
      performance.measure('carry: lift', { start: started })
    }
    const onDown = (event: PointerEvent): void => {
      // A tab or card still gliding home is home at once: the next press is never kept waiting on it.
      if (home || backing) reset()
      // A press still held from before (its let-go fell outside the window, or never came): over now, with all it left.
      else if (down) endPress()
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
      // Picked up: if the Bin takes it, the Bin and its orbit are up from this move on, and the haze answers the hand on
      // every move, whoever has the carry (a list's own drag too: a page carried down the sidebar's own tree is the
      // tree's until it is in the ring, and the Bin gave no sign it was near).
      if (!down.travelled) {
        const started = performance.now()
        openOrbit()
        // Its picture for the paper it becomes in the ring, taken while the row still stands whole in its list.
        const row = orbit ? rowOfSource(down.source) : null
        if (row) askPaper(row)
        // Timed, as the lift is: the first move's own share of a slow pick-up (keep-walk reads it).
        performance.measure('carry: pick-up (the orbit, the picture asked)', { start: started })
        // Favorites says it takes it from the pick-up too, where its heading is there to say it: with no Favorites yet its
        // place opens a row of its own, which would move a sidebar's rows from under the hand, so that waits (`begin`).
        if (pinRefOf(down.source.carried, down.source.node) && !down.source.node.closest('[data-side-drop="pinned"]') && (!down.source.node.closest('aside') || document.querySelector('.mf-pin-head'))) document.documentElement.dataset.splitPin = ''
      }
      down.travelled = true
      orbitHand(event.clientX, event.clientY)
      // Every move places the card, whoever has the carry. Handed back to the list (`hide`, below), the card fades out over
      // a tenth of a second; left where the last move put it, it sat a whole move behind the hand for those frames, wordless,
      // while the list's own card came up on the hand (round 6, 14 Dec: a page taken off quickly from beside the Bin up the
      // sidebar's Writing tree, 45px behind at the move it left the Bin's reach). Placed at once, never glided: a glide set off
      // from its last place kept it that same move behind (round 8).
      // Only a card still riding (just come off a row of tabs) keeps riding until it is there.
      const onHand = (): void => aimCard(handX(event.clientX), event.clientY - grab.y, event.clientX, event.clientY, !ride)
      if (!active) onHand()
      if (down.source.column) {
        // A list's own drag first: the places only while the pointer is at the page's edge.
        const box = area()
        const px = event.clientX
        // Over the sidebar's Queue or Pinned (not the one it came from): it can go there too.
        const side = queueAt(px, event.clientY)
        // Near the Bin (where its haze reddens) the carry stays the split's: over the sidebar on the way there it was
        // handed back to the list, and nothing built until the hand was on the Bin (the owner, 30 Nov).
        // Over the list's own column the list keeps it, however near the Bin: the Bin's reach ran into the list's lower rows,
        // and a row carried there lit nothing and said nothing, a folded group's row included, until the hand moved off
        // (qa/groups.mjs sweep). Read across only: for a list's row the column is the row the press began on, as wide as its
        // list but one row tall.
        const inColumn = px >= down.column.left - OUTSIDE && px <= down.column.right + OUTSIDE
        const nearBin = !inColumn && !!orbit && px >= orbit.box.left && px <= orbit.box.right && offMiddle(px, event.clientY) <= nearOf(orbit)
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
        // Balled up in the Bin's ring, or still opening out from it, the split keeps the row until its paper is flat: the
        // list's own drag takes it from there, at the next move. Handed over at once, the ball turned into the list's own
        // picture in one frame as the hand left the ring for the list beside it.
        if (active && back && !down.source.solo && (inRing || crumple.get() > 0)) return follow(event.clientX, event.clientY)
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
    /**
     * The press is over while the list's own drag had the carry (handed back to it, or the window lost the keys): the row
     * taken comes back to full ink and the paper goes, as when the split has it to the end (`reset`). Only `down` was let
     * go here before, so the row stayed faded in its list after the carry, read as greyed out (the owner, 19 Dec).
     */
    const endPress = (): void => {
      letGo()
      down = null
      closeOrbit()
    }
    /** Timed, as the lift is: a slow let-go says whether it was the drop's own work or the frames after it (keep-walk reads it). */
    const onUp = (event: PointerEvent): void => {
      const started = performance.now()
      try {
        letGoAt(event)
      } finally {
        performance.measure('carry: let go', { start: started })
      }
    }
    const letGoAt = (event: PointerEvent): void => {
      letSide()
      // Anything carried and let go before the places came up (a row short of the edge, a Home card put back where it was)
      // was a drag, not a click: it does not open (the owner, 29 Nov: "why does changing my mind and placing it back down
      // open it?").
      if (!active && down?.travelled) swallowClick()
      // Let go in its own list (the list's own drag had it all the way): the Bin's orbit goes.
      if (!active || !down) return endPress()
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
        // Its row there is found by its id (what it opens, less its kind: an Inbox capture filed into a folder is a note
        // there, and looked for as "capture:…" it was never found, so the card hung on the folder's row and faded there),
        // or a folder by its own id; with neither, it settles onto the place. A row carried as itself lands as itself, as
        // wide as it was in the hand and lying flat, never swapped for a see-through card of its title.
        const id = what.open ? what.open.slice(what.open.indexOf(':') + 1) : down?.source.node?.closest<HTMLElement>('[data-side-folder]')?.dataset.sideFolder ?? ''
        if (box && place) setLand({ shot: { id, title: what.title, icon, folded: box.height, within: null, row: taken ?? undefined }, wide: taken ? faceW.get() : undefined, words: null, box, into, only: place })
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
        // Picked with Inbox notes, only the kept ones go in.
        const picked = pickedWith(what).filter((row) => !row.hasAttribute('data-inbox')).map((row) => ({ type: row.dataset.type ?? '', id: row.dataset.id! })).filter((one) => PINNABLE.includes(one.type))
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
        // Into the Bin, let go anywhere in its ring: the ball drops in and the Bin wiggles (`dropIn`), with the Bin's own sound and a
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
          // The trackpad tapped as the ring was crossed: once a carry, so none more here.
          // A page carried from the sidebar's tree has no name on its row to be found by: the row in hand is the one.
          // The notice and the Bin's own sound wait for the ball to land in it (`dropIn`).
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
        // A note (a gem and a question too) or a task: what a folder keeps.
        const thing = { type: (type === 'task' || down.source.node?.closest('[data-task-row]') ? 'task' : 'capture') as FolderKind, id: opened ? opened[1] : what.row!.id }
        const folder = queued.dataset.keepDrop === 'none' ? null : { id: queued.dataset.keepDrop, name: queued.dataset.folderName ?? 'the folder' }
        // Every picked row with it, from any list (the Inbox's captures too), one notice and one Undo.
        const many = pickedWith(what).map((row) => ({ type: (row.dataset.type === 'task' ? 'task' : 'capture') as FolderKind, id: row.dataset.id! }))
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
      if (!active) return endPress()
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
      offCrumple()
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
      {orbitAt && <BinOrbit key="bin-orbit" at={orbitAt} near={near} standDown={standDown} glow={glow} ring={ring} excite={excite} wig={wig} />}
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
          {/* As the drawn ball, it shrinks into the ball at the point it was taken by. */}
          <motion.div className="absolute top-0 left-0" style={{ x: card.x, y: card.y, scale: cardScale, rotate: cardTurn, transformOrigin: `${GRIP_IN}px 50%`, translateY: '-50%', maxWidth: strip ? strip.width - 16 : undefined, opacity: inRow ? 0 : cardSeen }}
            exit={{ opacity: 0, transition: { duration: 0.1, ease: [0.42, 0, 0.58, 1] as const } }}>
            <CarriedCard attrs={{ 'data-split-card': '' }} under={sideUnder} row={rowFace} width={faceW} tilt={tilt} words={said ?? null} tint="var(--tt-color-text-brown)" className={strip ? 'w-full max-w-full' : undefined} title={carried.title} icon={kind ? <kind.icon className="size-3.5 shrink-0" style={{ color: kind.tint }} /> : <Columns2 className="size-3.5 shrink-0 opacity-70" />} />
          </motion.div>
          {/* The row balled up with no paper of its own: its middle on the hand, anywhere in the ring. */}
          <motion.div data-paper-ball="" aria-hidden className="absolute top-0 left-0 -mt-[28px] -ml-[28px] h-[56px] w-[56px]" style={{ x, y, scale: ballScale, rotate: ballTurn, opacity: ballSeen }}>
            <PaperBall />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>,
    document.body
  )
}

/** Where the Bin's orbit stands: its middle (the Bin's icon, centred in the sidebar's foot), how wide it is, the foot's own Bin button (the place it stands for), and the sidebar it is drawn in, with its box inside its border. */
type Orbit = {
  /** The circle's middle, on the sidebar's bottom edge, and how wide it is. */
  x: number
  y: number
  size: number
  /** Where the Bin stands in it, and where the ball falls. */
  bin: { x: number; y: number }
  /** The foot's own Bin button: the place the orbit stands for. */
  place: HTMLElement
  aside: HTMLElement
  box: { left: number; top: number; right: number; bottom: number }
}

/**
 * The orbit's motes, as the approved design lays them: forty, spread by the golden angle within the circle (as a share of
 * its radius, so they scale with it), 1.5 to 3px, every fourth one cream and the rest a soft red, each with its own
 * calm and lively pace and its own start.
 */
const MOTES = Array.from({ length: 40 }, (_, i) => {
  const turn = (i * 137.5 * Math.PI) / 180
  const out = (0.35 + ((i * 53) % 60) / 100) * (136 / 150)
  return { x: Math.cos(turn) * out, y: Math.sin(turn) * out, size: 1.5 + (i % 3) * 0.75, cream: i % 4 === 0, calm: 2.2 + (i % 5) * 0.45, lively: 0.7 + (i % 5) * 0.12, wait: (i * 0.37) % 2.4 }
})

/**
 * The Bin while something it takes is carried (the owner, 19 Dec, from "the region around the pill has no ring or reddish
 * atmosphere indicating that is the orbit" to "great, this is it, implement"): a plain bin icon, centred in the sidebar's
 * foot, and round it a faint red haze with fine grain and slow motes, half a circle standing on the sidebar's bottom
 * edge, a little narrower than the sidebar (main.css
 * `.mf-orbit`). Both come only as the hand comes near (`near`): far off nothing shows and the foot is as it always is.
 * The haze is drawn in the sidebar itself, behind its rows: cut by its own edges and corners, never over the list or past
 * the window's sidebar (the owner, 19 Dec: "this is not circle shaped and why is it overflowing OUT of the sidebar"),
 * and never over a row's words, icons or tree lines, which stained them and washed the row over it out (the owner,
 * 19 Dec: "are these apple/dia standards?"). The
 * haze reddens as the hand nears; inside its ring it is whole, with the ring's edge, and the motes cross-fade to a
 * livelier set the nearer the Bin, holding at their liveliest right over it (a cross-fade, never a pace changed while
 * running, which jumps). While a sidebar place has the hand the whole orbit shrinks to a soft shadow round the Bin
 * (`standDown`, SHADOW), and grows back as the hand leaves it. The icon never answers the hand: it only wiggles once on
 * its base when something lands in it (`wig`). Nothing here takes clicks; the carry reads the orbit's ring itself
 * (`inRingAt`). With Motion off nothing in it moves.
 */
function BinOrbit({ at, near, standDown, glow, ring, excite, wig }: { at: Orbit; near: MotionValue<number>; standDown: MotionValue<number>; glow: MotionValue<number>; ring: MotionValue<number>; excite: MotionValue<number>; wig: MotionValue<number> }): React.JSX.Element {
  const calm = still()
  const half = at.size / 2
  const calmSeen = useTransform(excite, (e) => 1 - 0.85 * e)
  const brighter = useTransform(excite, (e) => `brightness(${1 + 0.9 * e})`)
  // Stood down, the circle is SHADOW across and fainter, and its ring and motes are not shown.
  const shrink = useTransform(standDown, (d) => 1 - (1 - Math.min(1, SHADOW / at.size)) * d)
  const faint = useTransform(standDown, (d) => 1 - (1 - SHADOW_SEEN) * d)
  const air = useTransform(() => glow.get() * (1 - standDown.get()))
  const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: calm ? 0 : 0.16, ease: EASE } }
  // Only the motes that can be seen: the circle's lower half lies past the sidebar's foot, where its layer cuts it, and
  // a mote there would run all the while for nothing.
  const seen = (one: (typeof MOTES)[number]): boolean => {
    const [x, y] = [at.x + one.x * half, at.y + one.y * half]
    return x >= at.box.left && x <= at.box.right && y >= at.box.top && y <= Math.min(at.box.bottom, window.innerHeight)
  }
  const motes = (lively: boolean): React.JSX.Element[] => MOTES.map((one, i) => seen(one) && (
    <span key={i} className={cn('mf-mote', !calm && (lively ? 'mf-mote-lively' : 'mf-mote-calm'), one.cream && 'mf-mote-cream')}
      style={{ left: half + one.x * half, top: half + one.y * half, width: one.size, height: one.size, animationDuration: `${lively ? one.lively : one.calm}s`, animationDelay: `${one.wait}s` }} />
  )).filter((one): one is React.JSX.Element => !!one)
  const box = at.box
  return (
    <>
      {/* Its own layer in the sidebar, behind everything the sidebar holds (main.css `.mf-orbit`); the circle inside it,
          centred on the Bin. */}
      {createPortal(
      <motion.div data-bin-orbit="" aria-hidden {...fade} className="mf-orbit pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div data-orbit-circle="" className="mf-orbit-circle" style={{ left: at.x - half - box.left, top: at.y - half - box.top, width: at.size, height: at.size, scale: shrink, opacity: faint }}>
          <motion.div data-orbit-haze="" className="mf-orbit-haze" style={{ opacity: glow }} />
          <motion.div data-orbit-ring="" className="mf-orbit-ring" style={{ opacity: ring }} />
          <motion.div className="mf-orbit-air" style={{ opacity: air }}>
            <motion.svg className={cn('mf-orbit-grain', !calm && 'mf-orbit-grain-on')} width={at.size} height={at.size} style={{ filter: brighter }}>
              <filter id="mf-orbit-grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} /><feColorMatrix values="0 0 0 0 1  0 0 0 0 0.55  0 0 0 0 0.55  0 0 0 0.9 0" /></filter>
              <rect width={at.size} height={at.size} filter="url(#mf-orbit-grain)" />
            </motion.svg>
            <motion.div className="absolute inset-0" style={{ opacity: calmSeen }}>{motes(false)}</motion.div>
            <motion.div className="absolute inset-0" style={{ opacity: excite }}>{motes(true)}</motion.div>
          </motion.div>
        </motion.div>
      </motion.div>, at.aside)}
      {/* The Bin: the app's own bin drawing, centred in the foot, over the foot's row (faded out under it, main.css
          `data-bin-open`), seen as near as the hand is. It wiggles on its base, never round its middle. Drawn over the
          ball (its paper's stage, paper-crumple-flight.ts, and the drawn ball), which goes into it from behind: under
          them, a ball held or landing over the Bin hid it whole, and the Bin was never seen (the lead's frames, 19 Dec). */}
      <motion.div {...fade} className="pointer-events-none fixed z-[83]" style={{ left: at.bin.x, top: at.bin.y }}>
        <motion.div data-bin-mark="" aria-hidden className="flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-(--mf-muted-strong)" style={{ opacity: near }}>
          <motion.span className="flex" style={{ rotate: wig, transformOrigin: '50% 90%' }}><BinDrawing /></motion.span>
        </motion.div>
      </motion.div>
    </>
  )
}

/** The Bin's own drawing (places.tsx), at the size the orbit's middle shows it. */
function BinDrawing(): React.JSX.Element {
  const Drawn = binPlace().icon
  return <Drawn className="size-5" strokeWidth={1.8} />
}

/**
 * The row balled up, drawn, for when it has no paper of its own (Motion off, or the paper's stage busy): a crumpled
 * sheet, faceted, its creases in a darker paper, the size of a ball a hand closes round.
 */
function PaperBall(): React.JSX.Element {
  return (
    <svg width="56" height="56" viewBox="0 0 36 36" aria-hidden>
      <path d="M18 2 L27 5 L33 12 L34 21 L29 30 L20 34 L10 32 L4 25 L2 15 L8 6 Z" fill="#ece5d6" />
      <path d="M8 6 L15 14 L27 5 M15 14 L13 24 L4 25 M13 24 L22 22 L29 30 M22 22 L26 13 L33 12 M26 13 L15 14 M13 24 L20 34" fill="none" stroke="#b8ad97" strokeWidth={1.1} />
      <path d="M18 2 L27 5 L33 12 L34 21 L29 30 L20 34 L10 32 L4 25 L2 15 L8 6 Z" fill="none" stroke="#9c917c" strokeWidth={1} />
    </svg>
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
