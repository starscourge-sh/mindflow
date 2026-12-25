import { num } from '../../../main/dates.ts'
import { createRoot, type Root } from 'react-dom/client'
import type { EditorView } from '@tiptap/pm/view'
import { NodeSelection, type Transaction } from '@tiptap/pm/state'
import { Fragment, type Node as Block } from '@tiptap/pm/model'
import { Bookmark, Code, Columns2, Heading, Image, List, ListOrdered, ListTodo, Minus, Quote, Table, Type } from 'lucide-react'
import { CardAt, CarriedCard, CarriedCount, CarriedSelf, DropLine, OUT, RoomAt, SEE, SELF_LIFT, clearWay, makeWay, rester, restBox, roomWait, sideOf, slidePiece, piecesMoving, swallowClick, swallowRelease, type Self, type Spot } from '@/components/haligtree/carry'
import { LISTS, MOST, blocksOf as standAlone, columnFor, dropBeside, moveBlocks, placeBlocks, takeOut, type Beside } from '@/extensions/columns'
import { ITEMS, pickBetween } from '@/extensions/picked-blocks'
import { NodeRangeSelection } from '@tiptap/extension-node-range'
import { chime } from './sound'
import { slotTicker } from './proximity'
import { SETTLE, still } from './motion'
import { clip, cut } from '../../../main/clip'
import { blockWords } from './words-between'
import '@/lib/carry-cursor'

/**
 * A note's block carried by its grip, as the sidebar carries a folder (side-folders.tsx), in the one look every carry
 * has (components/haligtree/carry.tsx): past 5px the block lifts into the carried card, with its words (or its picture)
 * and what letting go would do; its own place is the quiet band; the blocks between glide aside on the one clock to
 * open room where it will land, the band with the one line through it; each new place a tick. Near another block's
 * outer quarter a line stands up beside that block, which leans aside: letting go makes a row of columns. Esc, or
 * letting go anywhere it cannot land, puts it back. The move is one step ⌘Z takes back.
 *
 * Carried by the pointer itself, not the browser's drag: during that, the pointer cannot be the grabbing hand.
 */

/** The block the grip stands beside now, as the drag handle says (its `onNodeChange`): what a carry from it lifts. */
const gripped = new WeakMap<EditorView, number>()

/**
 * Test only: what a carry did, step by step, for a probe that asked (qa/editor-stress.mjs with QA_DEBUG=1 sets
 * `window.__qaCarryLog` to an array). Nothing is kept when no probe asked.
 */
export function qaCarry(entry: Record<string, unknown>): void {
  const log = (window as { __qaCarryLog?: unknown[] }).__qaCarryLog
  if (Array.isArray(log)) log.push({ t: Math.round(performance.now()), ...entry })
}
/** A block in a few words, for the log. */
const said = (node: Block | null | undefined): string => (node ? `${node.type.name}${node.textContent ? ` “${node.textContent.slice(0, 24)}”` : ''}` : 'nothing')
export const gripOn = (view: EditorView, pos: number): void => void gripped.set(view, pos)

/** How far the pointer goes with the button held before the block lifts: the sidebar's own. */
const LIFT = 5
/**
 * Where a block carried near another's side goes beside it: its right quarter (and past it), and at its left a band
 * 20px into its words (a carry from the grip drifts 30px and more into the words on its way down, and
 * that must stay a carry down).
 */
const SIDE = 0.25
const NEAR_LEFT = 20

type Piece = { el: HTMLElement; pos: number; end: number; node: Block }
type Aim =
  | { kind: 'line'; gap: number; at: number; by: Piece; key: string; holds: string; bar?: { top: number; left: number; width: number } }
  | { kind: 'beside'; beside: Beside; box: { top: number; left: number; height: number; width: number }; lean: HTMLElement; words: string; refused: boolean; key: string; holds: string }
  | { kind: 'into'; into: Piece; words: string; key: string; holds: string }
type Held = {
  view: EditorView
  from: number
  to: number
  nodes: Block[]
  sources: HTMLElement[]
  /** The blocks it makes way among, in the note's order, as laid out at the lift. */
  pieces: Piece[]
  /**
   * Where each of them rests (the carried one among them, the rest in hand left out), from the note's top, read once at
   * the lift; a list's item carried among others, each item's own first line too (`head`), the middle it rests on to go in.
   */
  laid: { piece: Piece; top: number; height: number; left: number; width: number; head?: { top: number; height: number } }[]
  me: HTMLElement
  tall: number
  x: number
  y: number
  copy: boolean
  /** The column it sits in, if any, and how its row lay at the lift: carried out of it, the row moves as one piece. */
  column: Column | null
  /** What stands in the note's page outside its blocks (the offer under the last line): pushed down with the blocks over it. */
  extras: { el: HTMLElement; top: number }[]
  /** Taken by its own body, a picture is in hand as itself (carry.tsx CarriedSelf); null, the card. */
  self: Self | null
  /** Taken by its own body: what hands it to the system's drag, with the real file, once the pointer leaves the window. */
  out: (() => void) | null
  /** In hand as itself: the box the note scrolls in, whose top it is never carried above (`handAt`). */
  bounds: HTMLElement | null
  /** In hand as itself: the highest its top may stand now (`handAt`). */
  reach: number
  /** The place aimed at is where it already stands: letting go there puts it back, nothing moved. */
  home: boolean
  aim: Aim | null
  room: Spot | null
  /**
   * The room's own name while it is drawn (RoomAt's `place`): a new one at each place the pointer brings it to, so it
   * waits there for the blocks to make way; kept while the note's scroll brings it on (`scrolled`), the blocks are there
   * at once and the band with its line stays in sight, moved.
   */
  place: string
  scrolled: boolean
  kept: { key: string; how: 'before' | 'after' } | null
  ticks: ReturnType<typeof slotTicker>
  ring: string
  title: string
  icon: React.ReactNode
  /** Resting on an item's middle, as a list's row rests on another to become its step (carry.tsx `rester`). */
  rest: ReturnType<typeof rester>
  /** A column carried by its grip: resting on a place outside its own row, before that place is offered (carry.tsx `rester`). */
  far: ReturnType<typeof rester>
  /** A column carried by its grip: where it would land between the note's blocks, the thin line alone, nothing moved. */
  line: { top: number; left: number; width: number } | null
  /**
   * The thin line waits for the blocks to reach where it was placed (`roomWait`), as a room's line does, when it is
   * placed while blocks are still moving; `drawn` names each such placing, so its wait starts again.
   */
  waits: boolean
  drawn: number
  /**
   * The columns of rows it can go into, other than its own column: each one's box and the blocks in it, as laid out at
   * the lift (tops from the note's top). A row stood in the run as one block, so a line could go above or below it, or
   * beside it as a new column, but never in among a column's own lines (the owner, 17 Dec: "drag would not activate a
   * drop area within there").
   */
  cols: { top: number; height: number; left: number; width: number; cells: { piece: Piece; top: number; height: number }[]; end: number }[]
  /** The toggles, callouts and quotes it can go into (`hosts`), and the one it sits in (`own`), as laid out at the lift. */
  hosts: Host[]
  own: Host | null
  /**
   * Taken out of its own one only once meant: the grip sits left of where the words start, so the pointer at the lift is
   * already there. Out once it has gone 12px left of where it was lifted (`liftX`), or back left after being in (`wasIn`).
   */
  liftX: number
  wasIn: boolean
  /** Carried by the browser's own drag (a picture or file taken by itself): the system draws what is in hand. */
  away: boolean
  /** Lifted from a pick: let go, they are still picked where they land. */
  picked: boolean
  /** How many blocks are in hand, as their boxes counted them (a list picked whole, its items): the card says it. */
  count: number
}

/**
 * The column a carried block sits in (at any depth: a list's item in a column too), as its row lay at the lift, from the
 * note's top.
 */
type Column = {
  start: number
  end: number
  /** Its row: one piece, all its columns, when room opens over it. */
  row: HTMLElement
  rowPos: number
  rowEnd: number
  rowTop: number
  rowHeight: number
  /** How far the blocks after it in its column rise to close its place once it leaves (0: it is all the column holds, and the row folds only at the drop). */
  span: number
  /** How much shorter that leaves the row: what stands under the row rises by as much. */
  shrink: number
}

/**
 * A toggle, a callout or a quote: a block that holds blocks. As Notion does it, a block carried to the gap after one, held
 * right of where its words start (`inner`), goes in as its last block; held left of that, it goes after it at its own
 * level. A closed toggle's own line takes it in under it.
 */
type Host = {
  pos: number
  /** Just after the whole of it, at its own level. */
  after: number
  /** Where its blocks start and end: what goes in at its end goes in at `end`. */
  start: number
  end: number
  node: Block
  open: boolean
  /** Where its words start on screen: right of this is in it. */
  inner: number
  left: number
  width: number
  /** Its own top and foot, and its last block's foot, from the note's top. */
  top: number
  bottom: number
  last: number
  cells: { piece: Piece; top: number; height: number }[]
}
const HOSTS = new Set(['callout', 'blockquote', 'details'])

/** Each toggle, callout and quote in the note as it lies, and the one the carried blocks sit straight in. */
function hostsOf(view: EditorView, from: number, to: number, sources: HTMLElement[], page: number): { hosts: Host[]; own: Host | null } {
  const { doc } = view.state
  const hosts: Host[] = []
  let own: Host | null = null
  doc.descendants((node, pos) => {
    if (!HOSTS.has(node.type.name)) return true
    // Inside what is carried: it goes with it.
    if (pos >= from && pos < to) return false
    const toggle = node.type.name === 'details'
    if (toggle && node.lastChild?.type.name !== 'detailsContent') return true
    const body = toggle ? node.lastChild! : node
    const bodyAt = toggle ? pos + node.nodeSize - 1 - body.nodeSize : pos
    const start = bodyAt + 1
    const end = bodyAt + body.nodeSize - 1
    const el = view.nodeDOM(pos)
    if (!(el instanceof HTMLElement) || !el.getClientRects().length) return true
    const box = el.getBoundingClientRect()
    const cells: Host['cells'] = []
    body.forEach((cell, offset) => {
      const at = start + offset
      const dom = view.nodeDOM(at)
      if (!(dom instanceof HTMLElement) || sources.includes(dom) || !dom.getClientRects().length) return
      const r = dom.getBoundingClientRect()
      cells.push({ piece: { el: dom, pos: at, end: at + cell.nodeSize, node: cell }, top: r.top - page, height: r.height })
    })
    // Shut (a closed toggle, a folded callout): its lines are out of sight, no place to go in among.
    const open = cells.length > 0 && (!toggle || node.attrs.open !== false)
    const first = cells[0]?.piece.el ?? (toggle ? view.nodeDOM(pos + 1) : null)
    const inner = first instanceof HTMLElement ? first.getBoundingClientRect().left : box.left + 24
    const last = cells.length ? cells[cells.length - 1].top + cells[cells.length - 1].height : box.bottom - page
    const host: Host = { pos, after: pos + node.nodeSize, start, end, node, open, inner, left: box.left, width: box.width, top: box.top - page, bottom: box.bottom - page, last, cells }
    // The one it sits straight in: never a place to go into, its edge the way out.
    if (from >= start && to <= end && doc.resolve(from).depth === doc.resolve(start).depth) own = host
    else if (!(from >= pos && to <= pos + node.nodeSize)) hosts.push(host)
    return true
  })
  return { hosts, own }
}

let held: Held | null = null
let down: { view: EditorView; pos: number; x: number; y: number; column?: boolean } | null = null

/** The editor a grip belongs to: it sits beside the page it carries in. */
function viewOf(handle: HTMLElement): EditorView | null {
  for (let at = handle.parentElement; at; at = at.parentElement) {
    const root = at.querySelector<HTMLElement & { editor?: { view: EditorView } }>('.ProseMirror')
    if (root) return root.editor?.view ?? null
  }
  return null
}

/**
 * Written on the note's own blocks out of the editor's sight: seen, it reads a change as an edit and draws the block
 * again without it. The writes of one frame go together.
 */
const queued: (() => void)[] = []
function quietly(view: EditorView, change: () => void): void {
  queued.push(change)
  if (queued.length > 1) return
  queueMicrotask(() => {
    const all = queued.splice(0)
    const observer = view.isDestroyed ? null : (view as unknown as { domObserver?: { stop(): void; start(): void } }).domObserver
    observer?.stop()
    for (const one of all) one()
    observer?.start()
  })
}

/**
 * The blocks a carried one makes way among, in the note's order: each block of the note, a list's items standing for
 * the list, the carried block's own neighbours wherever it sits (inside a list item, a callout, a column: only its
 * own column, as the others stand beside it).
 */
function runOf(view: EditorView, from: number, to: number): Piece[] {
  const pieces: Piece[] = []
  const walk = (parent: Block, start: number, top: boolean): void =>
    parent.forEach((node, offset) => {
      const pos = start + offset
      const end = pos + node.nodeSize
      const inHand = pos >= from && end <= to
      const holds = !inHand && pos < from && to < end
      // A column carried by its own grip: its row stands as one piece, beside whose columns it can go.
      const ownRow = holds && node.type.name === 'columns' && view.state.doc.nodeAt(from)?.type.name === 'column'
      if (!inHand && !ownRow && node.type.name === 'columns') {
        if (holds) node.forEach((column, at) => void (pos + 1 + at < from && to < pos + 1 + at + column.nodeSize && walk(column, pos + 2 + at, false)))
        if (holds) return
      } else if (!inHand && !ownRow && (holds || (top && LISTS.has(node.type.name)))) return void walk(node, pos + 1, false)
      // What only stands as a part of what holds it (a toggle's title, a table's row) is no place to land before or
      // after: offered, a line between a toggle's title and its body let go there split the toggle, which cannot be
      // split, and the window stopped on “Invalid content for node details” (break-drag, 18 Dec).
      if (!inHand && !ownRow && !node.type.isInGroup('block') && !ITEMS.has(node.type.name)) return
      const el = view.nodeDOM(pos)
      if (el instanceof HTMLElement && el.getClientRects().length) pieces.push({ el, pos, end, node })
    })
  walk(view.state.doc, 0, true)
  return pieces
}

const KINDS: Record<string, [string, React.ComponentType<{ className?: string }>]> = {
  paragraph: ['', Type], heading: ['', Heading], listItem: ['', List], bulletList: ['', List], orderedList: ['', ListOrdered], taskItem: ['', ListTodo], taskList: ['', ListTodo],
  blockquote: ['Quote', Quote], codeBlock: ['Code', Code], table: ['Table', Table], horizontalRule: ['Divider', Minus], columns: ['Columns', Columns2], bookmark: ['Link', Bookmark], image: ['Picture', Image]
}
/** What the card says it carries: the block's first words, or what it is called (a link's title, a picture's words). */
function nameOf(node: Block): string {
  const words = blockWords(node).split('\n').map((line) => line.trim()).find(Boolean)
  const attrs = node.attrs as Record<string, unknown>
  const named = [attrs.title, attrs.alt, attrs.caption, attrs.label, attrs.name, attrs.href].find((one): one is string => typeof one === 'string' && !!one.trim())
  return cut(words ?? named ?? KINDS[node.type.name]?.[0] ?? '', 80) || (node.isTextblock ? 'Empty line' : 'Block')
}
/** Its picture where it has one (a picture, a link's card), else the mark of its kind. */
function iconOf(node: Block): React.ReactNode {
  const attrs = node.attrs as Record<string, unknown>
  // A picture as the note shows it: its cut-out or its painted copy when one is on, else its own file.
  const shown = attrs.cutoutOn && attrs.cutout ? attrs.cutout : attrs.paintedOn && attrs.painted ? attrs.painted : attrs.src
  const src = [shown, attrs.image, attrs.icon].find((one): one is string => typeof one === 'string' && /^(https?|haligtree|data|file):/.test(one))
  if (src) return <img src={src} alt="" draggable={false} className="size-5 shrink-0 rounded-[4px] object-cover" />
  const Kind = KINDS[node.type.name]?.[1] ?? Type
  return <Kind className="size-3.5 shrink-0 text-muted-foreground" />
}

/** Lifts the block the grip is on (or the picked blocks round it, the handle's own rule), its place held. `away`: by the browser's own drag. */
function lift(view: EditorView, pos: number, x: number, y: number, copy: boolean, away = false): Held | null {
  const { state } = view
  const node = state.doc.nodeAt(pos)
  if (!node || !view.editable) return (qaCarry({ at: 'lift refused', pos, why: !node ? 'no block at the position' : 'the note cannot be changed' }), null)
  let [from, to] = [pos, pos + node.nodeSize]
  const $pos = state.doc.resolve(pos)
  const { selection } = state
  // Picked blocks (extensions/picked-blocks.ts), the grip's own among them: all of them, together.
  const picked = selection instanceof NodeRangeSelection && pos >= selection.from && pos < selection.to
  if (picked) [from, to] = [selection.from, selection.to]
  else if (!selection.empty && !(selection instanceof NodeSelection)) {
    const [$a, $b] = [state.doc.resolve(selection.from), state.doc.resolve(selection.to)]
    const depth = $pos.depth
    if ($a.depth > depth && $b.depth > depth && $a.node(depth) === $pos.parent && $b.node(depth) === $pos.parent) {
      const [first, last] = [$a.before(depth + 1), $b.after(depth + 1)]
      if (first <= from && to <= last) [from, to] = [first, last]
    }
  }
  // What goes, as whole blocks: a pick that reaches into a list takes its items in a list of their own.
  const nodes: Block[] = []
  state.doc.slice(from, to).content.forEach((one) => void nodes.push(one))
  const sources: HTMLElement[] = []
  state.doc.nodesBetween(from, to, (one, at) => {
    if (at < from || at + one.nodeSize > to) return true
    const dom = view.nodeDOM(at)
    if (dom instanceof HTMLElement) sources.push(dom)
    return false
  })
  if (!sources.length) return null
  // The page is read as it rests: blocks still gliding home from the carry before (taken again at once, or brought
  // back into the window a moment after leaving it) are home now, so no place is read off a block mid-slide.
  clearWay(true)
  const pieces = runOf(view, from, to)
  const me = pieces.find((one) => one.pos === from)?.el ?? sources[0]
  const [first, last] = [sources[0].getBoundingClientRect(), sources[sources.length - 1].getBoundingClientRect()]
  // What the editor's own drop and the beside code read: the block in hand (lib/columns.ts draggedOf).
  ;(view as unknown as { dragging: unknown }).dragging = { slice: state.doc.slice(from, to), move: !copy, node: nodes.length === 1 ? NodeSelection.create(state.doc, from) : undefined }
  // A copy (⌥ held at the lift) leaves the block where it is, in sight: only the room where the copy lands opens.
  quietly(view, () => {
    if (!copy) for (const one of sources) (one.dataset.carried = ''), (one.dataset.carryHeld = '')
    view.dom.dataset.carrying = ''
  })
  const ticks = slotTicker()
  const ring = holderOf(view, from)
  ticks.start(`own:${from}`)
  const page = view.dom.getBoundingClientRect().top
  // A list's items in hand (never a copy): each other item's own first line is where it rests to go in under that one.
  const items = !copy && nodes.every((one) => ITEMS.has(one.type.name))
  const laid = pieces.filter((piece) => piece.el === me || !sources.includes(piece.el)).map((piece) => {
    const box = piece.el.getBoundingClientRect()
    const line = items && piece.el !== me && ITEMS.has(piece.node.type.name) ? view.nodeDOM(piece.pos + 1) : null
    const head = line instanceof HTMLElement ? line.getBoundingClientRect() : null
    return { piece, top: box.top - page, height: box.height, left: box.left, width: box.width, head: head ? { top: head.top - page, height: head.height } : undefined }
  }).sort((a, b) => a.top - b.top)
  const column = columnOf(view, from, to, laid, me, first.top - page, last.bottom - page, page)
  // What else stands in the page, outside every block: it goes down with the blocks over it when the page grows.
  const under = (el: Element | null): Element | null => {
    let at = el
    while (at && at.parentElement !== view.dom) at = at.parentElement
    return at
  }
  const holders = new Set([...pieces.map((piece) => under(piece.el)), ...sources.map(under), under(column?.row ?? null)])
  const extras = [...view.dom.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el.getAttribute('contenteditable') === 'false' && !holders.has(el) && el.getClientRects().length > 0)
    .map((el) => ({ el, top: el.getBoundingClientRect().top - page }))
  // Every other column a row holds, and its lines: what it can go in among. Never a row into a row.
  const cols: Held['cols'] = []
  // As they would stand there: a list's items in a list of their own kind (lib/place-blocks.ts). Read as bare items, a
  // task or a bullet carried over a column was never offered its lines, only the note's gap under the row.
  const body: Block[] = []
  standAlone(state.doc, from, to).forEach((one) => void body.push(one))
  if (body.every((one) => one.type.name !== 'columns' && one.type.name !== 'column' && view.state.schema.nodes.column.contentMatch.matchType(one.type)))
    state.doc.forEach((row, rowAt) => {
      if (row.type.name !== 'columns') return
      row.forEach((col, colAt) => {
        const start = rowAt + 1 + colAt
        if (start < from && to < start + col.nodeSize) return
        const el = view.nodeDOM(start)
        if (!(el instanceof HTMLElement) || !el.getClientRects().length) return
        const box = el.getBoundingClientRect()
        const cells: Held['cols'][number]['cells'] = []
        col.forEach((cell, cellAt) => {
          const pos = start + 1 + cellAt
          const dom = view.nodeDOM(pos)
          if (!(dom instanceof HTMLElement) || sources.includes(dom)) return
          const at = dom.getBoundingClientRect()
          cells.push({ piece: { el: dom, pos, end: pos + cell.nodeSize, node: cell }, top: at.top - page, height: at.height })
        })
        if (cells.length) cols.push({ top: box.top - page, height: box.height, left: box.left, width: box.width, cells, end: start + col.nodeSize - 1 })
      })
    })
  const fits = body.every((one) => one.type.name !== 'columns' && one.type.name !== 'column' && view.state.schema.nodes.column.contentMatch.matchType(one.type))
  const { hosts: all, own } = hostsOf(view, from, to, sources, page)
  // What can hold them: never a copy into the toggle it came from, never a toggle into itself.
  const hosts = fits && !copy ? all : []
  // An open one's lines are places among which it goes in, as a column's are: its box starts where its words do.
  for (const host of hosts) if (host.open && host.cells.length) cols.push({ top: host.cells[0].top, height: host.last - host.cells[0].top, left: host.inner, width: host.left + host.width - host.inner, cells: host.cells, end: host.end })
  // Held still on an item's middle: the aim is read again, as no move comes.
  const rest = rester(() => void (held && point(held)))
  const far = rester(() => void (held && point(held)))
  const count = nodes.reduce((sum, one) => sum + (picked && LISTS.has(one.type.name) ? one.childCount : 1), 0)
  return { view, from, to, nodes, sources, pieces, laid, me, tall: last.bottom - first.top, x, y, copy, column, cols, extras, self: null, out: null, bounds: null, reach: -Infinity, home: false, aim: null, room: null, place: 'own', scrolled: false, kept: null, ticks, ring, title: nameOf(picked ? nodes[0] : node), icon: iconOf(picked ? nodes[0] : node), rest, far, line: null, waits: false, drawn: 0, away, picked, count, hosts, own: copy ? null : own, liftX: x, wasIn: false }
}

/** The column the blocks from `from` to `to` sit in, and what leaving it would do to its row, read once at the lift. */
function columnOf(view: EditorView, from: number, to: number, laid: Held['laid'], me: HTMLElement, top: number, bottom: number, page: number): Column | null {
  const $in = view.state.doc.resolve(from)
  let depth = $in.depth
  while (depth > 0 && $in.node(depth).type.name !== 'column') depth--
  if (depth < 2) return null
  const [start, end, rowPos, rowNode] = [$in.start(depth), $in.end(depth), $in.before(depth - 1), $in.node(depth - 1)]
  const [row, own] = [view.nodeDOM(rowPos), view.nodeDOM($in.before(depth))]
  if (!(row instanceof HTMLElement) || !(own instanceof HTMLElement)) return null
  // Its column's other blocks, in the order they lie: those after it rise by its own place with the air under it.
  const inner = laid.filter((each) => each.piece.el !== me && each.piece.pos >= start && each.piece.end <= end)
  const after = inner.filter((each) => each.piece.pos >= to)
  const before = inner.filter((each) => each.piece.end <= from)
  const last = before[before.length - 1]
  const span = Math.max(0, after.length ? after[0].top - top : last ? bottom - (last.top + last.height) : 0)
  // Where its column ends now, and where the tallest of the others does: the row is as tall as its tallest column.
  const foot = after.length ? after[after.length - 1].top + after[after.length - 1].height : bottom
  const ownTop = own.getBoundingClientRect().top
  let others = -Infinity
  let stacked = false
  rowNode.forEach((each, offset) => {
    const at = rowPos + 1 + offset
    const el = view.nodeDOM(at)
    if (!(el instanceof HTMLElement) || el === own) return
    // A narrow page stacks a row's columns one under another: the row is then shorter by all its column loses.
    if (Math.abs(el.getBoundingClientRect().top - ownTop) > 1) stacked = true
    // Its last block's foot (the column's own box is stretched to the row's height).
    const last = each.lastChild ? view.nodeDOM(at + each.nodeSize - 1 - each.lastChild.nodeSize) : null
    if (last instanceof HTMLElement) others = Math.max(others, last.getBoundingClientRect().bottom - page)
  })
  const shrink = stacked ? span : Math.max(0, Math.min(span, foot - others))
  const box = row.getBoundingClientRect()
  return { start, end, row, rowPos, rowEnd: rowPos + rowNode.nodeSize, rowTop: box.top - page, rowHeight: box.height, span, shrink }
}

/**
 * How tall what is carried will stand where it lands, `width` wide: its own height, but a picture its column held
 * narrower than the width it asks for stands at that width outside it, and taller by as much. The room is as tall as
 * what will land there, as it will be drawn there.
 */
function landTall(one: Held, width: number): number {
  const img = one.nodes.length === 1 && one.nodes[0].type.name === 'image' && one.me instanceof HTMLImageElement ? one.me : null
  const asked = /^[\d.]+px$/.test(String(one.nodes[0]?.attrs.width ?? '')) ? parseFloat(String(one.nodes[0].attrs.width)) : 0
  const wide = img?.offsetWidth ?? 0
  if (!img || !wide || !asked || asked <= wide + 1) return one.tall
  return Math.round(one.tall * (Math.min(asked, width) / wide))
}

/**
 * A block carried out of its column to a place between the note's own blocks: what the drop would leave, drawn before
 * it. The room opens at that place and everything under it goes down by the room, the row as ONE piece with all its
 * columns. (The row was no piece at all and its column's blocks stood in the run as if they were the note's own: the
 * blocks over the row slid down onto its other columns, which never moved, their words drawn on top of each other,
 * and the room for "just over the row" was drawn at the next block of the column, a picture's height too low, over
 * words. The owner, 16 Dec.) In its column the blocks after it rise to close its place, and what stands under the row
 * rises by as much as that leaves the row shorter. A copy closes nothing. All of it is read off the page as it lay at
 * the lift (`laid`, `column`): no slide is measured from a block that is itself sliding.
 */
function leaveColumn(one: Held, column: Column, at: number, by: { left: number; width: number }, quiet: (change: () => void) => void, now: boolean): Spot {
  const [span, shrink] = one.copy ? [0, 0] : [column.span, column.shrink]
  const tall = landTall(one, by.width)
  // The room opens at the head of the first thing at or after the place, as it lay; after everything, under the last.
  let top = Infinity
  let foot = 0
  const slides: [HTMLElement, number][] = []
  for (const each of one.laid) {
    const { piece } = each
    if (piece.el === one.me) continue
    if (piece.pos >= column.start && piece.end <= column.end) {
      slides.push([piece.el, piece.pos >= one.to ? -span : 0])
      continue
    }
    const under = piece.pos >= column.rowEnd ? shrink : 0
    if (piece.pos >= at) top = Math.min(top, each.top - under)
    foot = Math.max(foot, each.top + each.height - under)
    slides.push([piece.el, (piece.pos >= at ? tall : 0) - under])
  }
  if (column.rowPos >= at) top = Math.min(top, column.rowTop)
  foot = Math.max(foot, column.rowTop + column.rowHeight - shrink)
  slides.push([column.row, column.rowPos >= at ? tall : 0])
  if (top === Infinity) top = foot
  const rowFoot = column.rowTop + column.rowHeight
  for (const extra of one.extras) slides.push([extra.el, (extra.top >= top - 1 ? tall : 0) - (extra.top >= rowFoot - 1 ? shrink : 0)])
  for (const [el, y] of slides) slidePiece(el, y, quiet, now)
  return { top: one.view.dom.getBoundingClientRect().top + top, height: tall, left: by.left, width: by.width, own: false }
}

/**
 * Not out of its column: its row is at home, and what stands outside the blocks goes down only under a room that makes
 * the page longer (`under`, the room's top from the window's: a copy's room, or a list's last item going just past its
 * list), as the blocks after that room do. Left where it was, the last block slid down over it.
 */
function rowHome(one: Held, quiet: (change: () => void) => void, now: boolean, under: number | null = null): void {
  if (one.column) slidePiece(one.column.row, 0, quiet, now)
  const page = one.view.dom.getBoundingClientRect().top
  for (const extra of one.extras) slidePiece(extra.el, under !== null && page + extra.top >= under - 1 ? one.tall : 0, quiet, now)
}

/** What holds a place in the note: a crossing of it is the firm tick. */
const holderOf = (view: EditorView, at: number): string => {
  const $at = view.state.doc.resolve(Math.min(at, view.state.doc.content.size))
  return $at.depth ? `${$at.before()}` : 'note'
}

/** A column carried by its grip: its own row, as laid out at the lift. */
const ownRowOf = (one: Held): Held['laid'][number] | null =>
  one.nodes.length === 1 && one.nodes[0].type.name === 'column' && !one.copy ? one.laid.find((each) => each.piece.node.type.name === 'columns' && each.piece.pos < one.from && one.from < each.piece.end) ?? null : null
/** How far above or below its own row a carried column goes before it means "out of the row". */
const ROW_HOLD = 24

/**
 * What letting go here would do. A column carried by its grip keeps to its own row until the pointer is clearly out of
 * it (ROW_HOLD past its top or foot): along the row the line stands at once in the gap it would open, and a hand that
 * wavers up and down never flips it to a line above or below the row. Out of the row, a place is offered only once the
 * pointer has rested on it (carry.tsx DWELL, as pages and tasks wait), and nothing in the note moves until the drop
 * (the owner, 16 Dec: "it was suggesting spots above and then below then repeat ... its fighting with me").
 */
function aimOf(one: Held): Aim | null {
  const row = ownRowOf(one)
  if (!row) return spotOf(one)
  const top = one.view.dom.getBoundingClientRect().top + row.top
  const inRow = one.y >= top - ROW_HOLD && one.y <= top + row.height + ROW_HOLD && one.x >= row.left - 96 && one.x <= row.left + row.width + 96
  const along = inRow ? alongRow(one, row.piece) : undefined
  if (along !== undefined) return (one.far.undwell(), along)
  const spot = spotOf(one)
  return spot && one.far.rested(spot.key) ? spot : null
}

/**
 * Along its own row: beside the column whose span (its half gaps either side included) the pointer is over, on the side
 * of its middle the pointer is on; past either end, beside the end column. Its own place, null: no line. A row stacked
 * on a narrow page is read as any other blocks (undefined).
 */
function alongRow(one: Held, piece: Piece): Aim | null | undefined {
  const { view, x } = one
  const boxes: { pos: number; el: HTMLElement; box: DOMRect }[] = []
  piece.node.forEach((_column, offset) => {
    const el = view.nodeDOM(piece.pos + 1 + offset)
    if (el instanceof HTMLElement) boxes.push({ pos: piece.pos + 1 + offset, el, box: el.getBoundingClientRect() })
  })
  if (boxes.length !== piece.node.childCount || boxes.some((one) => Math.abs(one.box.top - boxes[0].box.top) > 1)) return undefined
  const mine = boxes.findIndex((each) => each.pos === one.from)
  let at = boxes.findIndex((each, i) => x < (boxes[i + 1] ? (each.box.right + boxes[i + 1].box.left) / 2 : Infinity))
  if (at < 0) at = boxes.length - 1
  const { pos, el, box } = boxes[at]
  const side = x < box.left + box.width / 2 ? 'left' : 'right'
  // Where it already stands: its own column, or the side of a neighbour that touches it.
  if (at === mine || (side === 'left' && at === mine + 1) || (side === 'right' && at === mine - 1)) return null
  return { kind: 'beside', beside: { kind: 'column', pos, side }, box: { top: box.top, left: box.left, height: box.height, width: box.width }, lean: el, words: `Move here, ${num(boxes.length)} side by side`, refused: false, key: `beside:${pos}:${side}`, holds: `beside:${pos}` }
}

/**
 * Where a picture in hand as itself stands, its top left from the window's: held at the point it was taken by, but never
 * higher than the top of the note's words (`bounds`, the box the note scrolls in). Carried up past that, it stays
 * there and the pointer slides up it to the edge, where the note scrolls down to it: held by its middle, the painting
 * stood over the note's title while the note scrolled under it (the owner's pictures, 16 Dec). Taken where it stood
 * partly above that edge already, it may stay as high as it was; once lower, no higher than the edge.
 */
function handAt(one: Held): { left: number; top: number } | null {
  const { self } = one
  if (!self) return null
  const top = one.y - self.dy
  const edge = one.bounds?.getBoundingClientRect().top ?? -Infinity
  one.reach = Math.min(edge, Math.max(one.reach, top))
  return { left: one.x - self.dx, top: Math.max(top, one.reach) }
}
/**
 * The height a place is read at: the pointer's, wherever the thing in hand was taken by. Read at a picture's own top
 * edge (as it once was, so a painting held by its middle would not land with its top at the pointer and drop half its
 * height), a picture taken near its foot aimed far above the hand, over its own empty place, and no line and no "Side
 * by side" ever showed (the owner, 18 Dec: "if i drag the image from the bottom...nothing?"). That drop stays solved
 * at the set-down instead (`land`, `Standing.shown`): the note scrolls so the picture's new top is where the line or
 * room showed it, and it glides there from where it was held.
 */
const aimY = (one: Held): number => one.y

/** What holds the blocks at a place (the note's column, a column of a row, a list): where its words start and how wide they run. */
const columnAt = (view: EditorView, at: number): { left: number; width: number } | null => {
  const $at = view.state.doc.resolve(at)
  const holder = $at.depth ? view.nodeDOM($at.before()) : view.dom
  if (!(holder instanceof HTMLElement)) return null
  const [box, pad] = [holder.getBoundingClientRect(), getComputedStyle(holder)]
  const left = box.left + parseFloat(pad.paddingLeft || '0')
  return { left, width: Math.max(0, box.right - parseFloat(pad.paddingRight || '0') - left) }
}

/**
 * The thin line for a place between blocks, as they rest (`gapLine`), as wide as what holds them (the note's column, a
 * column of a row, a list). Read off the note's own blocks at that place, a row of columns one block with all its
 * columns, never off the run's neighbours: carried out of a column, the run's block over the place was its column's last line while the other column ran on lower, and the
 * line was drawn through that column's words (the owner's pictures, 16 Dec: across “tested himself as they”).
 */
function lineAt(one: Held, at: number): { top: number; left: number; width: number } | null {
  const { view } = one
  const $at = view.state.doc.resolve(at)
  const [parent, index] = [$at.parent, $at.index()]
  const rest = (pos: number): ReturnType<typeof restBox> | null => {
    const el = view.nodeDOM(pos)
    return el instanceof HTMLElement && el.getClientRects().length ? restBox(el) : null
  }
  const above = index > 0 ? rest(at - parent.child(index - 1).nodeSize) : null
  const below = index < parent.childCount ? rest(at) : null
  const column = columnAt(view, at)
  if (!column || (!above && !below)) return null
  return { top: gapLine(above, below), left: column.left + 12, width: Math.max(0, column.width - 20) }
}

/**
 * Where a thin line stands between two blocks (tops and heights on one scale), nothing making way: at the head of the
 * block after, where the top of what is let go will land, 4px over it; between two blocks with little air, halfway,
 * clear of both. Halfway across a wide gap, a picture let go under a numbered list landed 30px under its line, and a
 * column let go over a picture 30px under its own (break-drag, 18 Dec: "it landed at 330, the line showed 300").
 * After the last block, just under it; before the first, just over it.
 */
function gapLine(above: { top: number; height: number } | null | undefined, below: { top: number } | null | undefined): number {
  if (above && below) return Math.max((above.top + above.height + below.top) / 2, below.top - 4)
  return below ? below.top - 4 : above ? above.top + above.height + 4 : 0
}

/** What letting go here would do, read off the blocks as they lay at the lift: so the room never chases itself. */
function spotOf(one: Held): Aim | null {
  const { view, x } = one
  const y = aimY(one)
  const page = view.dom.getBoundingClientRect()
  // Off the note: nowhere, and letting go puts it back.
  if (x < page.left - 96 || x > page.right + 96 || y < page.top - 48 || y > page.bottom + 96) return null
  // Where each rests now: as at the lift, moved by as much as the note has scrolled since.
  const top = page.top
  const laid = one.laid.map((each) => ({ piece: each.piece, box: { top: top + each.top, height: each.height, left: each.left, width: each.width } }))
  let over = laid[0]
  let off = Infinity
  for (const each of laid) {
    const far = y < each.box.top ? each.box.top - y : y > each.box.top + each.box.height ? y - each.box.top - each.box.height : 0
    if (far < off) (off = far), (over = each)
  }
  if (!over) return null
  const beside = off === 0 && over.piece.el !== one.me ? besideOf(one, over.piece, over.box) : null
  if (beside) return beside
  const inColumn = cellOf(one, top)
  if (inColumn) return inColumn
  // A closed toggle's own line, its middle: in under it, at its end, as Notion takes it (lit whole, opened at the drop).
  const shut = one.hosts.find((host) => !host.open && host.node.type.name === 'details' && host.pos === over.piece.pos)
  if (shut && off === 0) {
    const middle = (y - over.box.top) / Math.max(1, over.box.height)
    if (middle > 0.25 && middle < 0.75) {
      const whole = nameOf(shut.node)
      const name = clip(whole, 20)
      return { kind: 'into', into: over.piece, words: `Move into “${name}”`, key: `into:${shut.pos}`, holds: `into:${shut.pos}` }
    }
  }
  // Rested on another item's own line, its middle: in under it. Until then, it only moves beside it.
  const head = one.laid[laid.indexOf(over)].head
  const middle = head ? (y - top - head.top) / Math.max(1, head.height) : -1
  const into = middle > 0.28 && middle < 0.72 ? intoOf(one, over.piece) : null
  if (!into) one.rest.undwell()
  else if (one.rest.rested(into.key)) return into
  const key = String(over.piece.pos)
  const how = sideOf(one.kept, key, crossed(one, laid.indexOf(over), over.box, y))
  one.kept = { key, how }
  const index = laid.indexOf(over)
  const at = how === 'before' ? over.piece.pos : over.piece.end
  const edge = edged(one, at, top)
  qaCarry({ at: 'nearest', over: said(over.piece.node), off: Math.round(off), how, edged: edge ? edge.key : null })
  return edge ?? { kind: 'line', gap: how === 'before' ? index - 1 : index, at, by: over.piece, key: `line:${at}`, holds: holderOf(view, at) }
}

/**
 * At a toggle's, a callout's or a quote's edge the pointer's x says the level, as in Notion: in the gap after one, held
 * right of where its words start it goes in as its last block, the line drawn in from there; held left, after it. Carried
 * out of its own one, left of where its words start at its first or last gap, it leaves it, before or after it. The
 * line stays where it is between the levels and only its start moves (carry.tsx DropLine glides), nothing making way.
 */
function edged(one: Held, at: number, page: number): Aim | null {
  const { x } = one
  const bar = (top: number, left: number, right: number): { top: number; left: number; width: number } => ({ top: page + top, left: left + 6, width: Math.max(24, right - left - 12) })
  // Under one: the same thin line at either level, so going from one level to the other only its start glides.
  const under = one.hosts.find((host) => host.open && host.after === at)
  // (Where it already stands, at that level: home, as any line there.)
  if (under && x < under.inner && (at === one.from || at === one.to)) return null
  if (under && x < under.inner) return { kind: 'line', gap: -1, at, by: one.pieces[0], key: `line:${at}`, holds: holderOf(one.view, at), bar: bar(under.bottom + 4, under.left, under.left + under.width) }
  const into = under
  if (into) return { kind: 'line', gap: -1, at: into.end, by: into.cells[into.cells.length - 1]?.piece ?? one.pieces[0], key: `line:${into.end}`, holds: holderOf(one.view, into.end), bar: bar(into.last + 4, into.inner, into.left + into.width) }
  const own = one.own
  if (!own) return null
  const first = at === own.start || at === own.pos
  const last = at === own.end || at === own.after
  if (x >= own.inner) one.wasIn = true
  if (x < own.inner && (one.wasIn || x <= one.liftX - 12) && (first || last)) {
    const out = first ? own.pos : own.after
    return { kind: 'line', gap: -1, at: out, by: one.pieces[0], key: `line:${out}`, holds: holderOf(one.view, out), bar: bar(first ? own.top - 4 : own.bottom + 4, own.left, own.left + own.width) }
  }
  // Just past its own one's foot, held right of where its words start: it stays in, at its end (home, when it is the last).
  if (x >= own.inner && at === own.after) {
    const me = one.laid.findIndex((each) => each.piece.el === one.me)
    if (one.to === own.end) return { kind: 'line', gap: me, at: one.to, by: one.laid[me].piece, key: `line:${one.to}`, holds: holderOf(one.view, one.to) }
    return { kind: 'line', gap: -1, at: own.end, by: one.laid[me].piece, key: `line:${own.end}`, holds: holderOf(one.view, own.end), bar: bar(own.last + 4, own.inner, own.left + own.width) }
  }
  return null
}

/**
 * In among a column's own lines, when the pointer is over that column (another row's, or a neighbour of its own): a
 * thin line between the two lines it falls between, or under the last one when it is lower down the column's empty
 * foot. Nothing makes way, as for a column carried out of its row: the other column stands beside it, and sliding its
 * lines down would move them out of line with their neighbours.
 */
function cellOf(one: Held, page: number): Aim | null {
  const { x } = one
  const y = aimY(one)
  // The innermost: a callout in a column is the callout's lines.
  const col = one.cols.filter((each) => x >= each.left && x <= each.left + each.width && y >= page + each.top && y <= page + each.top + each.height).sort((a, b) => a.width * a.height - b.width * b.height)[0]
  if (!col) return null
  const index = col.cells.findIndex((cell) => y < page + cell.top + cell.height / 2)
  const before = index < 0 ? null : col.cells[index]
  const after = index < 0 ? col.cells[col.cells.length - 1] : col.cells[index - 1] ?? null
  const at = before ? before.piece.pos : after!.piece.end
  // Where it already is, among its own column's lines: nothing to show.
  if (at === one.from || at === one.to) return null
  const line = before && after ? (after.top + after.height + before.top) / 2 : before ? before.top - 4 : after!.top + after!.height + 4
  return { kind: 'line', gap: -1, at, by: (before ?? after)!.piece, key: `line:${at}`, holds: holderOf(one.view, at), bar: { top: page + line, left: col.left + 6, width: col.width - 12 } }
}

/**
 * How far down a block the pointer is, 0 at its top and 1 at its foot, as the side it would land on reads it. A block
 * much taller than the one carried (a picture over a line) is passed once the pointer is 24px past its
 * near edge, not at its middle: carried up from under a picture, the line's card sat over the picture with only its own
 * empty place open below until the pointer was past the picture's middle (the user, 25 Nov). Now the picture glides
 * down out of the way and the room opens above it as soon as the card is into it.
 */
function crossed(one: Held, index: number, box: { top: number; height: number }, y: number): number {
  const at = (y - box.top) / Math.max(1, box.height)
  const me = one.laid.findIndex((each) => each.piece.el === one.me)
  if (index < 0 || me < 0 || index === me || box.height < one.tall * 2) return at
  const into = Math.min(box.height / 2, 24)
  // Coming up from under it: before it, unless still within its foot; coming down from over it: after it, unless still within its head.
  if (me > index) return y > box.top + box.height - into ? 0.9 : 0.1
  return y < box.top + into ? 0.1 : 0.9
}

/**
 * A list's items rested on another item: in under it, after its own items, as Tab puts an item under the one above.
 * The words are the lists' own: a task's step as in Tasks, any other item as a sidebar folder is moved into.
 */
function intoOf(one: Held, piece: Piece): Extract<Aim, { kind: 'into' }> | null {
  const list = one.view.state.doc.resolve(one.from).parent
  const item = piece.node
  if (!ITEMS.has(item.type.name) || !LISTS.has(list.type.name)) return null
  // Its last list takes them where it is of their kind; else a list of their kind goes at its end, where it may hold one.
  if (item.lastChild?.type !== list.type && !item.contentMatchAt(item.childCount).matchType(list.type)) return null
  // Short enough to leave the card room for what it carries: the words never wrap or push its title out.
  const whole = nameOf(item)
  const name = clip(whole, 20)
  const step = item.type.name === 'taskItem' && one.nodes[0].type.name === 'taskItem'
  return { kind: 'into', into: piece, words: step ? `Make it a subtask of “${name}”` : `Move into “${name}”`, key: `into:${piece.pos}`, holds: `into:${piece.pos}` }
}

/** Lets go on an item: the carried items go in under it, one step for ⌘Z. A list they emptied goes with them. */
function nestInto(one: Held, piece: Piece): boolean {
  const { view, from, to, nodes } = one
  const { state } = view
  // A closed toggle: in at the end of its body, and it opens to show them, as a toggle's own line has always taken
  // what is let go on it (extensions/block-gestures.ts); left shut, the block went out of sight with nothing to say where.
  if (piece.node.type.name === 'details') {
    const toggle = state.doc.nodeAt(piece.pos)
    if (!toggle) return false
    const tr = state.tr
    if (!moveBlocks(tr, { from, to }, nodes.length === 1 ? NodeSelection.create(state.doc, from) : null, piece.pos + toggle.nodeSize - 2, Fragment.from(nodes))) return false
    const at = tr.mapping.map(piece.pos)
    const now = tr.doc.nodeAt(at)
    if (now?.type.name === 'details' && 'open' in now.attrs) tr.setNodeMarkup(at, undefined, { ...now.attrs, open: true })
    view.dispatch(tr.setMeta('hideDragHandle', true))
    return true
  }
  const list = state.doc.resolve(from).parent
  const item = state.doc.nodeAt(piece.pos)
  if (!item) return false
  const join = item.lastChild?.type === list.type
  const at = piece.pos + item.nodeSize - (join ? 2 : 1)
  const tr = state.tr.deleteRange(from, to)
  tr.insert(tr.mapping.map(at), join ? Fragment.from(nodes) : list.type.create(null, nodes))
  view.dispatch(tr.setMeta('hideDragHandle', true))
  return true
}

/** The item letting go would put the carried ones under: lit as a sidebar folder is (haligtree-editor.scss). */
let lit: HTMLElement | null = null
function light(view: EditorView, el: HTMLElement | null): void {
  if (lit === el) return
  const was = lit
  lit = el
  quietly(view, () => {
    if (was) delete was.dataset.dropHot
    if (el) el.dataset.dropHot = ''
  })
}

/** Near the outer quarter of a block it can stand beside: where that row's new column would be. */
function besideOf(one: Held, piece: Piece, box: { top: number; left: number; height: number; width: number }): Aim | null {
  const { view, x } = one
  const { doc } = view.state
  // What a new column would hold: the blocks in hand (a list's items in a list of their own kind), never a copy.
  if (one.copy || !columnFor(doc, one.from, one.to)) return null
  const $from = doc.resolve(one.from)
  const $at = doc.resolve(piece.pos)
  // What it stands beside: a row's column (the one under the pointer, for a row itself), else the note's block holding it.
  let row: Block | null = null
  let rowPos = -1
  let pos = $at.depth ? $at.before(1) : piece.pos
  let dom = view.nodeDOM(pos)
  // A row's columns as laid out at rest: the row's own slide left out.
  let slid = 0
  if (piece.node.type.name === 'columns' || $at.node(1)?.type.name === 'columns') {
    rowPos = piece.node.type.name === 'columns' ? piece.pos : $at.before(1)
    row = doc.nodeAt(rowPos)
    if (!row) return null
    const rowEl = view.nodeDOM(rowPos)
    slid = rowEl instanceof HTMLElement ? new DOMMatrixReadOnly(getComputedStyle(rowEl).transform).m42 : 0
    // The column under the pointer, by its whole box: a narrow page stacks a row's columns one under another.
    let found = -1
    row.forEach((_column, offset) => {
      const el = view.nodeDOM(rowPos + 1 + offset)
      const area = el instanceof HTMLElement ? el.getBoundingClientRect() : null
      if (area && found < 0 && x >= area.left - 12 && x <= area.right + 12 && aimY(one) >= area.top - slid - 8 && aimY(one) <= area.bottom - slid + 8) found = rowPos + 1 + offset
    })
    if (found < 0) return null
    pos = found
    dom = view.nodeDOM(found)
  }
  const target = doc.nodeAt(pos)
  if (!target || !(dom instanceof HTMLElement)) return null
  // An empty line is a place to drop into, not beside.
  if (target.isTextblock && !target.content.size) return null
  // Beside what it is part of is where it already is.
  if (one.from >= pos && one.to <= pos + target.nodeSize && !row) return null
  // As laid out at rest: a row's column by the row's slide left out, any other block by its own.
  const drawn = dom.getBoundingClientRect()
  const area = row ? { top: drawn.top - slid, left: drawn.left, width: drawn.width, height: drawn.height } : pos === piece.pos ? box : restBox(dom)
  const side = x < area.left + Math.min(area.width * SIDE, NEAR_LEFT) ? 'left' : x > area.left + area.width * (1 - SIDE) ? 'right' : null
  if (!side || x < area.left) return null
  // Taken out of this row as it goes (all its column holds, or a column of it carried by its grip): one fewer there.
  const column = one.nodes.length === 1 && one.nodes[0].type.name === 'column'
  const whole = $from.parent.type.name === 'column' && one.from === $from.start() && one.to === $from.end()
  const leaving = !!row && (column ? $from.before() === rowPos : whole && $from.before($from.depth - 1) === rowPos)
  if (row && leaving && (column ? pos === one.from : $from.before() === pos)) return null
  const count = row ? row.childCount - (leaving ? 1 : 0) : 1
  const refused = count >= MOST
  const beside: Beside = { kind: row ? 'column' : 'wrap', pos, side }
  // Within its own row nothing is added: the row keeps its count, the carried one only changes place.
  const words = refused ? `A row holds ${MOST} side by side at most` : row && leaving ? `Move here, ${count + 1} side by side` : row ? `Add a column, ${count + 1} side by side` : 'Side by side'
  return { kind: 'beside', beside, box: { top: area.top, left: area.left, height: area.height, width: area.width }, lean: dom, words, refused, key: `beside:${pos}:${side}`, holds: `beside:${pos}` }
}

/** The block a carried one would stand beside leans away from its line, a little; `now`, it is simply back. */
let leaning: { el: HTMLElement; move: Animation } | null = null
function lean(el: HTMLElement | null, by: number, now = false): void {
  if (leaning?.el === el) return
  const was = leaning
  leaning = null
  if (was && now) was.move.cancel()
  else if (was) {
    was.move.reverse()
    was.move.onfinish = () => was.move.cancel()
  }
  if (!el || still()) return
  leaning = { el, move: el.animate([{ translate: '0 0' }, { translate: `${by}px 0` }], { duration: 220, easing: 'cubic-bezier(0.42, 0, 0.58, 1)', fill: 'forwards' }) }
}
/** Reads the aim afresh, makes way for it, ticks a new place and draws the card; `again`, the note scrolled under it: the room and its line are placed again too. */
function point(one: Held, again = false): void {
  const next = aimOf(one)
  if (again || next?.key !== one.aim?.key) {
    // A new place the scroll brought under a still pointer: the scroll is the motion, so the blocks are there at once
    // and the room keeps its name (the band and its line in sight, moved); a new place the pointer brought, a new room.
    if (next?.key !== one.aim?.key) (one.scrolled = again), (one.place = again ? one.place : next?.key ?? 'own')
    const now = one.scrolled
    if (next?.key !== one.aim?.key) qaCarry({ at: 'aim', x: Math.round(one.x), y: Math.round(one.y), kind: next?.kind ?? 'nowhere', key: next?.key ?? null, by: next?.kind === 'line' ? said(next.by.node) : null, holds: next?.holds ?? null, words: next && 'words' in next ? next.words : null })
    one.aim = next
    const quiet = (change: () => void): void => quietly(one.view, change)
    const all = one.pieces.filter((piece) => piece.el === one.me || !one.sources.includes(piece.el)).map((piece) => piece.el)
    const ownColumn = one.nodes.length === 1 && one.nodes[0].type.name === 'column'
    one.line = null
    one.home = false
    if (next?.kind === 'line' && next.bar) {
      // In among another column's lines: the thin line alone, everything at home.
      makeWay(all, one.me, null, one.tall, quiet, now)
      rowHome(one, quiet, now)
      one.line = next.bar
      one.room = null
      lean(null, 0)
    } else if (next?.kind === 'line' && one.self) {
      // A picture in hand as itself, as large as it stands in the note: nothing makes way while it is carried, and no
      // band is drawn, only the thin line where its top would land, or nothing at all where it already stands. The page
      // reads as a page at every place, and letting go moves everything to its new place at once, gliding there
      // (`land`). Made way for, its caption slid into its emptied place and under it while it moved, a band as tall as
      // the painting stood empty at home and again wherever it was aimed, and the blocks over its row slid onto the
      // row's other column (the owner, 16 Dec: "you've got some work to do here").
      makeWay(all, one.me, null, one.tall, quiet, now)
      rowHome(one, quiet, now)
      // A copy (⌥) is never home: it goes in beside itself.
      one.home = !one.copy && (next.at === one.from || next.at === one.to)
      one.line = one.home ? null : lineAt(one, next.at)
      one.room = null
      lean(null, 0)
    } else if (next?.kind === 'line' && ownColumn && !one.copy) {
      // A column out of its row: only the thin line where it would land, halfway between the blocks either side; nothing
      // makes way until the drop, so the page never shifts under the pointer.
      makeWay(all, one.me, null, one.tall, quiet, now)
      rowHome(one, quiet, now)
      const page = one.view.dom.getBoundingClientRect().top
      const [above, below] = [one.laid[next.gap], one.laid[next.gap + 1]]
      const by = restBox(next.by.el)
      const y = gapLine(above, below)
      one.line = { top: page + y, left: by.left + 12, width: by.width - 20 }
      one.room = null
      lean(null, 0)
    } else if (next?.kind === 'line') {
      // Its own place is where it lands in the note, not its neighbour in the run: a column's last block (or a list's
      // last item) carried to just past its row (or list) moves out, though nothing comes between them in the run. It
      // is a move out of its column all the same (`leaveColumn`): the room opens among the note's own blocks, its row
      // going down as one piece when the room is over it, and its column closes over the place it leaves.
      const me = one.laid.findIndex((each) => each.piece.el === one.me)
      const away = !!one.column && (next.at < one.column.start || next.at > one.column.end)
      // At the level it would land, as wide as what holds that place: beside a small picture, the line was only as wide
      // as the picture (the owner, 25 Dec).
      const by = columnAt(one.view, next.at) ?? restBox(next.by.el)
      if (away && one.column) one.room = leaveColumn(one, one.column, next.at, by, quiet, now)
      else {
        // A copy leaves no place to close over: its block stays.
        const leaves = one.copy || (next.at !== one.from && next.at !== one.to && (next.gap === me || next.gap === me - 1))
        const spot = leaves ? makeWay(all.filter((el) => el !== one.me), one.me, next.gap >= me ? next.gap - 1 : next.gap, one.tall, quiet, now) : makeWay(all, one.me, next.gap, one.tall, quiet, now)
        rowHome(one, quiet, now, leaves && spot ? spot.top : null)
        one.room = spot && { ...spot, left: by.left, width: by.width }
      }
      lean(null, 0)
    } else {
      // Beside a block, into an item, or nowhere: nothing opens, all at home, its own place the band. A column carried by
      // its grip is its own band: it keeps its box in the row, only its blocks out of sight (haligtree-editor.scss
      // `.mf-column[data-carried]`); a band drawn over it stood apart from its neighbours, inset and without the card's
      // edge (the owner, 16 Dec: "you dont notice that things are misaligned there").
      rowHome(one, quiet, now)
      makeWay(all, one.me, null, one.tall, quiet, now)
      const home = restBox(one.me)
      // A picture in hand as itself leaves its place bare: the painting itself is what is carried, and a band as tall as
      // it stood empty there. Aimed beside a block or into one, its place is bare too: one place, one mark, and the
      // band at home beside the upright line read as two places it would land (the lead's frames, 17 Dec).
      one.room = one.copy || ownColumn || one.self || next ? null : { ...home, height: one.tall, own: true }
      // The block beside which it would go into a new row leans away from the line. A row's columns hold still: leaned,
      // a column slid into the gap and the gaps either side of it went uneven under the pointer.
      lean(next?.kind === 'beside' && !next.refused && next.beside.kind === 'wrap' ? next.lean : null, next?.kind === 'beside' ? (next.beside.side === 'left' ? 8 : -8) : 0)
    }
    // Blocks still on their way: the thin line waits for them there, never drawn across one still moving (break-drag,
    // 18 Dec: the line under the quote drawn at once while the quote still slid home through it).
    if (one.line && piecesMoving()) (one.drawn++, (one.waits = true))
    else if (!one.line) one.waits = false
    // Its own line lit (a task's line sits inside the task's own view, which keeps nothing written on itself).
    const line = next?.kind === 'into' ? one.view.nodeDOM(next.into.node.type.name === 'details' ? next.into.pos : next.into.pos + 1) : null
    light(one.view, line instanceof HTMLElement ? line : null)
    if (next?.kind === 'beside' && next.refused) document.documentElement.dataset.dragRefused = ''
    else delete document.documentElement.dataset.dragRefused
    const holds = next ? next.holds : one.ring
    const own = !next || (next.kind === 'line' && (!!one.room?.own || one.home))
    // Aimed somewhere else: a column carried by its grip lets go of its tint at home (haligtree-editor.scss).
    if (own) delete document.documentElement.dataset.blockAimed
    else document.documentElement.dataset.blockAimed = ''
    one.ticks(own ? `own:${one.from}` : next!.key, holds !== one.ring)
    one.ring = holds
  }
  draw()
}

/**
 * Lets go: where the card said (a move, or a row of columns), or back home (Esc, nowhere, a refusal). `heard`: its
 * sound. `lands`: put back, it glides home from the hand; not when the system's drag takes it from the hand instead.
 */
function end(drop: boolean, heard = true, lands = true): void {
  const one = held
  held = null
  down = null
  stopListening()
  if (!one) return
  const { view, aim, sources, from, to, nodes } = one
  qaCarry({ at: drop ? 'let go' : 'put back', aim: aim?.kind ?? 'nowhere', key: aim?.key ?? null, home: one.home, own: !!one.room?.own, carried: nodes.map(said) })
  delete document.documentElement.dataset.dragging
  delete document.documentElement.dataset.dragRefused
  delete document.documentElement.dataset.blockCarry
  delete document.documentElement.dataset.blockAimed
  let moved = false
  one.rest.undwell()
  one.far.undwell()
  light(view, null)
  // Where everything stood as it was let go, read before the note changes: what it lands from.
  const first = view.isDestroyed || still() ? null : standing(one, !!(drop && aim))
  let range: [number, number] | null = null
  if (drop && aim && !view.isDestroyed) {
    if (aim.kind === 'beside' && !aim.refused) moved = dropBeside(view, true, aim.beside, { from, to, node: nodes.length === 1 ? nodes[0] : null })
    else if (aim.kind === 'into') moved = nestInto(one, aim.into)
    else if (aim.kind === 'line' && !one.room?.own && !one.home) {
      const tr = view.state.tr
      const content = Fragment.from(nodes)
      const dragged = nodes.length === 1 ? NodeSelection.create(view.state.doc, from) : null
      if (one.copy) moved = (placeBlocks(tr, aim.at, content, view.state.doc.resolve(from).parent), true)
      // A column out of its row stands alone: its blocks go in at the line, and its row folds as it leaves.
      else if (dragged && nodes[0].type.name === 'column') moved = !!(tr.insert(aim.at, nodes[0].content), takeOut(tr, dragged), true)
      else moved = moveBlocks(tr, { from, to }, dragged, aim.at, content)
      // Carried from a pick, they are still picked where they landed, as Notion leaves them.
      if (moved) range = [tr.mapping.map(aim.at, -1), tr.mapping.map(aim.at, 1)]
      if (range && one.picked) tr.setSelection(pickBetween(tr.doc, ...range))
      // The handle forgets the block it was on: left alone it keeps a position from before the move.
      if (moved) range = dispatchFollowing(view, tr.setMeta('hideDragHandle', true), range)
    }
  }
  ;(view as unknown as { dragging: unknown }).dragging = null
  // Let go with a move: at once as the drop left it, nothing gliding there a second time. Put back: they glide home.
  clearWay(moved)
  lean(null, 0, moved)
  quietly(view, () => {
    for (const el of sources) delete el.dataset.carried, delete el.dataset.carryHeld
    delete view.dom.dataset.carrying
  })
  draw()
  if (heard) chime(moved ? 'gather' : 'stay')
  if (moved) view.focus()
  // Last in the same quiet batch as the writes above (each slide taken off, the carried marks off): the blocks stand
  // where the move put them, not yet painted, and the landing is never read before them. Put back (Esc, nowhere, a
  // refusal), it lands at home the same way while the blocks round it glide back there.
  if (first && lands) quietly(view, () => land(view, first, moved ? nodes : null, range, moved || one.copy || one.away ? [] : sources))
  else settled()
}

/**
 * Sends the move and says where what landed stands once the editor's own tidying is done: its plugins may change the
 * note again in the same step (a list the move emptied taken away, two lists side by side made one), and every place
 * after what they changed moves. Read off the move alone, a bullet carried down past a numbered list was looked for
 * where its emptied list had stood, found nowhere, and glided in from its old home, not from the card in the hand
 * (break-drag, 18 Dec: "it set off from 538,303, not from the card in the hand at 596,407").
 */
function dispatchFollowing(view: EditorView, tr: Transaction, range: [number, number] | null): [number, number] | null {
  type Heard = { transaction: Transaction; appendedTransactions: Transaction[] }
  const editor = (view.dom as HTMLElement & { editor?: { on(event: 'transaction', fn: (heard: Heard) => void): unknown; off(event: 'transaction', fn: (heard: Heard) => void): unknown } }).editor
  const after: Transaction[] = []
  const hear = (heard: Heard): void => void (heard.transaction === tr && after.push(...heard.appendedTransactions))
  editor?.on('transaction', hear)
  view.dispatch(tr)
  editor?.off('transaction', hear)
  if (!range) return null
  let [start, end] = range
  for (const one of after) [start, end] = [one.mapping.map(start, -1), one.mapping.map(end, 1)]
  return [start, end]
}

/* The landing ------------------------------------------------------------------------------------------------------ */

/**
 * Let go, the block lands as a sticker does (stickers.css): from where it was let go it glides to its new place on the
 * sticker's own curve and time, settling with the same little spring, and the blocks around it glide to where they now
 * stand, so text that makes room beside or under it moves there instead of jumping (the owner, 14 Dec: "i like how
 * graceful setting down a sticker is ... its just a abrupt glitchy drop"). Motion off or Reduce motion: it is simply
 * there. Read as a FLIP: where each stood, where each now stands, and each drawn back to where it was, then let go.
 */
type Spot2 = { left: number; top: number }
type Standing = { /** What stands in the page outside its blocks, and its top from the page's. */ extras: Map<HTMLElement, number>; from: Spot2 | null; at: { x: number; y: number }; blocks: Map<Block, Spot2>; byWords: Map<string, Spot2[]>; /** In hand as itself (a picture taken by its body): its middle and how wide it was drawn, so it lands from exactly there. */ hand: { x: number; y: number; width: number; top: number; bounds: HTMLElement | null } | null; /** Where the drop said it would land, its top on screen (the room's, or the block it goes beside): set down there. */ shown: number | null; /** The page's top on screen as it was let go: each block glides from where it was seen, wherever the page now is. */ page: number }

/**
 * What a block holds, as a name to find it by after the move: the same block may come back from the move as a new
 * node (a plugin tidying the note after it, a block's name taken off a copy), so it is found again by its kind and
 * words, in the note's order, when it is not the very same.
 */
const wordsOf = (node: Block): string => `${node.type.name}|${node.childCount}|${String(node.attrs.src ?? '')}|${node.textContent.slice(0, 160)}`

/** The note's blocks a landing moves among: each block of the note, and for a row of columns each column's blocks. */
function blocksOf(view: EditorView): [Block, HTMLElement][] {
  const all: [Block, HTMLElement][] = []
  const walk = (parent: Block, start: number): void =>
    parent.forEach((node, offset) => {
      const pos = start + offset
      if (node.type.name === 'columns') return void node.forEach((column, at) => walk(column, pos + 2 + at))
      const el = view.nodeDOM(pos)
      if (el instanceof HTMLElement) all.push([node, el])
    })
  walk(view.state.doc, 0)
  return all
}

function standing(one: Held, dropped: boolean): Standing {
  const page = one.view.dom.getBoundingClientRect()
  // The carried card, where the pointer let it go; carried by the browser's own drag, the pointer itself.
  // (carry.tsx CardAt puts the card in the page's body, outside this carry's own layer: looked for inside the layer it
  // was never found, and a block let go glided in from a box centred on the pointer, not from the card in the hand.)
  const card = one.away || one.self ? null : document.querySelector<HTMLElement>('[data-block-card]')?.getBoundingClientRect()
  const blocks = new Map<Block, Spot2>()
  const byWords = new Map<string, Spot2[]>()
  if (dropped) for (const [node, el] of blocksOf(one.view)) {
    if (one.nodes.includes(node)) continue
    // Where it is seen now: its slide aside (carry.tsx makeWay) counted in, so a block caught mid-slide goes on from there.
    const box = el.getBoundingClientRect()
    const at = { left: box.left - page.left, top: box.top - page.top }
    blocks.set(node, at)
    const key = wordsOf(node)
    ;(byWords.get(key) ?? byWords.set(key, []).get(key)!).push(at)
  }
  const self = one.self
  const at = handAt(one)
  // Drawn risen about its middle, so its top in hand is a little above where it is held from.
  const hand = self && at ? { x: at.left + self.width / 2, y: at.top + self.height / 2, width: self.width * SELF_LIFT, top: at.top - (self.height * (SELF_LIFT - 1)) / 2, bounds: one.bounds } : null
  // (In hand as itself, between blocks the thin line marks it, halfway across the gap; beside a block, that block's top.)
  const shown = one.aim?.kind === 'beside' ? one.aim.box.top : one.line ? one.line.top : one.room && !one.room.own ? one.room.top : null
  const extras = new Map<HTMLElement, number>()
  if (dropped) for (const el of one.view.dom.children) if (el instanceof HTMLElement && el.getAttribute('contenteditable') === 'false' && el.getClientRects().length) extras.set(el, el.getBoundingClientRect().top - page.top)
  return { extras, from: card ? { left: card.left, top: card.top } : null, at: { x: one.x, y: one.y }, blocks, byWords, hand, shown, page: page.top }
}

function land(view: EditorView, first: Standing, nodes: Block[] | null, range: [number, number] | null, home: HTMLElement[]): void {
  if (view.isDestroyed) return settled()
  const { duration, easing } = SETTLE
  // What landed: the blocks now in the range the move put them in, or (beside a block, into an item) the same blocks
  // wherever the note now holds them (the very blocks, else ones the same, as a plugin may have redrawn one since).
  const find = (is: (node: Block, pos: number) => boolean, within = range): HTMLElement[] => {
    const found: HTMLElement[] = []
    view.state.doc.descendants((node, pos) => {
      if (within && (pos >= within[1] || pos + node.nodeSize <= within[0])) return false
      if (!is(node, pos)) return true
      const el = view.nodeDOM(pos)
      if (el instanceof HTMLElement) found.push(el)
      return false
    })
    return found
  }
  const very = !nodes ? home.filter((el) => el.isConnected) : range ? find((node, pos) => pos >= range[0] && pos + node.nodeSize <= range[1]) : find((node) => nodes.includes(node))
  // Not found in its range (a change the move never saw moved it): the very blocks let go, wherever they stand; a column
  // carried out of its row lands as its own blocks. Found nowhere, they glided in from their old home as if they had
  // only made way, never from the card in the hand.
  const kept = nodes?.flatMap((one) => (one.type.name === 'column' ? Array.from({ length: one.childCount }, (_, i) => one.child(i)) : [one])) ?? []
  const anywhere = !very.length && nodes && range ? find((node) => kept.includes(node), null) : []
  const landed = very.length || !nodes ? very : anywhere.length ? anywhere : range ? very : find((node) => nodes.some((one) => one.eq(node)))
  const moves: Animation[] = []
  // In hand as itself, it is set down where the drop said: the note scrolls under it so its new place's top is where
  // the room (or the block it goes beside) stood as it was let go, and everything is read on screen from there. Out of
  // its column the row it left shrank by its height, and the picture landed 600px above the hand, the page jumping
  // under it (the lead's run, 17 Dec). (Matched to its top in hand instead, a picture taken near its foot scrolled the
  // note by most of its height as it landed.) Put back (Esc, nowhere), it glides home and the note stays where it is.
  const setDown = nodes && first.hand && landed.length === 1 ? first.hand : null
  if (setDown?.bounds && landed[0].isConnected) setDown.bounds.scrollTop += landed[0].getBoundingClientRect().top - (first.shown ?? setDown.top)
  const page = view.dom.getBoundingClientRect()
  const seen = (top: number, bottom: number): boolean => bottom > 0 && top < window.innerHeight
  const glide = (el: HTMLElement, dx: number, dy: number, curve: string, scale = 1, see = 1): void => {
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && scale === 1 && see === 1) return
    // Nothing is left on it once it has landed: no fill, so its own size and place are all it has again.
    moves.push(el.animate([{ translate: `${dx}px ${dy}px`, scale: String(scale), opacity: see }, { translate: '0 0', scale: '1', opacity: 1 }], { duration, easing: curve }))
  }
  const lead = landed[0]?.getBoundingClientRect()
  if (lead && first.hand && landed.length === 1 && lead.width) {
    // In hand as itself: it goes on from exactly where and how large it was held, middle to middle, and settles to its
    // own size in its own place, as a sticker set down does.
    // See-through in hand (carry.tsx SEE), it comes back solid as it settles, never at once.
    glide(landed[0], first.hand.x - (lead.left + lead.width / 2), first.hand.y - (lead.top + lead.height / 2), easing, first.hand.width / lead.width, SEE)
  } else if (lead) {
    // From the card's corner; carried by the browser's drag, from its middle under the pointer.
    const from = first.from ?? { left: first.at.x - lead.width / 2, top: first.at.y - lead.height / 2 }
    for (const el of landed) glide(el, from.left - lead.left, from.top - lead.top, easing)
  }
  // The rest glide from where they stood on the carry's own curve: words that make room move, never bounce. (Put back,
  // they are already gliding home: carry.tsx clearWay.)
  const taken = new Map<string, number>()
  if (nodes) for (const [node, el] of blocksOf(view)) {
    if (landed.includes(el)) continue
    const key = wordsOf(node)
    const order = taken.get(key) ?? 0
    taken.set(key, order + 1)
    const was = first.blocks.get(node) ?? first.byWords.get(key)?.[order]
    if (!was) continue
    const box = el.getBoundingClientRect()
    // Where it was seen as it was let go, on screen: the note scrolled since (above) counts as a move too.
    const dx = was.left - (box.left - page.left)
    const dy = was.top + first.page - box.top
    if (!seen(box.top, box.bottom) && !seen(box.top + dy, box.bottom + dy)) continue
    glide(el, dx, dy, OUT)
  }
  // What stands in the page outside its blocks (the offer under the last line) glides with them, never jumps.
  if (nodes) for (const [el, was] of first.extras) {
    if (!el.isConnected) continue
    const dy = was + first.page - el.getBoundingClientRect().top
    if (Math.abs(dy) >= 0.5) glide(el, 0, dy, OUT)
  }
  settled(moves)
}

/**
 * A carry is over once its landing is: what places itself by the note's words (the mode's pill at the note's foot,
 * components/count/word-count.tsx) stands down from the lift until then and looks for its place again now. Placed while
 * the blocks made way and glided, “Normal” went from the note's foot to its middle and back (the owner's pictures, 16 Dec).
 */
let landing = 0
/** Told on the document once a carry's landing is over (word-count.tsx and the editor's grip look again then). */
export const LANDED = 'haligtree:carry-landed'
/**
 * Runs `run` now, or, with a block in the hand, once it has landed: what comes to a note by itself (an offer under its
 * title or its words) waits until then. Its room moved the page under the held block, which was let go three lines from
 * where it was aimed (editor-stress, 23 Dec: a name offered above gave way to a tag offered below).
 */
export const onceLanded = (run: () => void): void => {
  const { blockCarry, blockLanding } = document.documentElement.dataset
  if (blockCarry === undefined && blockLanding === undefined) run()
  else document.addEventListener(LANDED, run, { once: true })
}
function settled(moves: Animation[] = []): void {
  const mine = ++landing
  document.documentElement.dataset.blockLanding = ''
  void Promise.allSettled(moves.map((one) => one.finished)).then(() => {
    if (mine !== landing) return
    delete document.documentElement.dataset.blockLanding
    document.dispatchEvent(new Event(LANDED))
  })
}

/* The card and the room, drawn by carry.tsx's own pieces ------------------------------------------------------------ */

let root: Root | null = null
function draw(): void {
  const one = held
  if (!root) {
    if (!one) return
    const host = Object.assign(document.createElement('div'), { className: 'contents' })
    host.dataset.blockCarryLayer = ''
    document.body.append(host)
    root = createRoot(host)
  }
  if (!one) return root.render(null)
  const { aim, room } = one
  const many = one.count > 1 ? one.count : 0
  const words = !aim ? null : aim.kind !== 'line' ? aim.words : room?.own || one.home ? null : `${one.copy ? 'Copy' : 'Move'}${many ? ` ${many}` : ''} here`
  const side = aim?.kind === 'beside' ? aim : null
  root.render(
    <>
      {/* Carried by the browser's own drag, the system draws what is in hand (the picture, or the file's card): one thing in the hand. */}
      {/* Taken by its own body, a picture is in hand as itself: what is in hand is what was taken. */}
      {one.self && <CarriedSelf self={one.self} x={one.x} y={one.y} at={handAt(one) ?? undefined} words={words} refused={!!side?.refused} />}
      {!one.away && !one.self && (
        <CardAt x={one.x} y={one.y}>
          <div className="relative">
            <CarriedCard attrs={{ 'data-block-card': '' }} icon={one.icon} title={one.title} words={words} refused={!!side?.refused} />
            {/* How many, hanging under the card, as Writing's lists carry several. */}
            {many ? <CarriedCount n={many} /> : null}
          </div>
        </CardAt>
      )}
      {/* Over a picture in hand as itself, whose top edge it marks: under it, it was hidden by the very picture it places. */}
      {/* From one level to the next (into a toggle, a callout, a quote and out) the one line glides there, never jumps. */}
      {one.line && <DropLine key={`line:${one.drawn}`} fixed how={aim?.kind === 'line' ? `block:${aim.at}` : 'line'} style={{ ...one.line, ...(one.self ? { zIndex: 81 } : {}), ...(still() ? {} : { transition: `left 140ms ${OUT}, width 140ms ${OUT}, top 140ms ${OUT}`, animation: one.waits && !one.scrolled ? roomWait() : undefined }) }} />}
      {room && <RoomAt at={room} how={aim?.kind === 'line' ? `block:${aim.at}` : 'own'} place={aim?.kind === 'line' ? one.place : 'own'} now={one.scrolled} />}
      {/* Beside a block: the line stands up at the seam its new column will open at, the height of the block. */}
      {side && !side.refused && (
        <DropLine fixed upright how={`beside:${side.beside.side}`} style={{ top: side.box.top, height: side.box.height, left: side.beside.side === 'left' ? side.box.left - 10 : side.box.left + side.box.width + 8, animation: one.nodes[0]?.type.name === 'column' ? undefined : roomWait(), ...(one.self ? { zIndex: 81 } : {}) }} />
      )}
    </>
  )
}

/* The pointer and the keys -------------------------------------------------------------------------------------------- */

/** In hand: the page knows it is carrying, the column's grip goes, and (`heard`) the lift is heard. */
function begin(heard: boolean): void {
  document.documentElement.dataset.dragging = ''
  document.documentElement.dataset.blockCarry = ''
  hideColumnGrip()
  if (heard) chime('lift')
}

function move(event: PointerEvent): void {
  if (!down) return
  // No button held any more: it was let go, though its release has not come (a trackpad lifted, the release outside
  // the window). Letting go does what the card said, as a release does; it put the block back with nothing done (the
  // owner, 17 Dec: "the indication comes up but somes times as soon as i let go, nothing happens").
  if (!(event.buttons & 1)) return end(!!held)
  if (!held) {
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) < LIFT) return
    held = lift(down.view, down.pos, event.clientX, event.clientY, event.altKey)
    if (!held) return void ((down = null), stopListening())
    qaCarry({ at: 'lifted by the grip', from: held.from, to: held.to, carried: held.nodes.map(said), picked: held.picked })
    begin(true)
  }
  held.x = event.clientX
  held.y = event.clientY
  // Taken by its own body and now past the window's edge: it is the system's to carry from here, with the real file.
  if (held.out && (event.clientX < 0 || event.clientY < 0 || event.clientX >= window.innerWidth || event.clientY >= window.innerHeight)) return handOver(held, down.pos)
  point(held)
}

/* A picture or file taken by its own body: the same carry, in the note's own window --------------------------------- */

/**
 * A picture or file card kept in the app, taken by its own body (extensions/drag-out.ts): inside the window it is this
 * same carry, begun from the picture instead of the grip. The pointer carries it, the app draws it (the picture itself
 * in hand, carry.tsx CarriedSelf; a file's card as the grip's), the blocks make way, each place ticks, Esc puts it
 * back, letting go moves it in one step for ⌘Z. Only once the pointer leaves the window does the system's drag begin,
 * with the real file, for Finder or another app (`out`).
 *
 * It was the system's drag from the first pixel, so that it could leave: the Mac drew a see-through copy half the size
 * (the uncut file for a cut-out), other apps' drop shelves woke at every move inside a note, Esc and the grabbing hand
 * were the system's, and the carry heard only `dragover` (the owner, 16 Dec: "you've got some work to do here").
 */
export function carryByBody(view: EditorView, pos: number, x: number, y: number, copy: boolean, out: () => void): boolean {
  forget()
  end(false)
  const one = lift(view, pos, x, y, copy)
  qaCarry({ at: 'taken by its body', pos, lifted: !!one, carried: one?.nodes.map(said) ?? null })
  if (!one) return false
  one.self = selfOf(one, x, y)
  one.out = out
  // The box the note scrolls in: the hand is never carried above its top, the note's title over it (`handAt`).
  for (let at = view.dom.parentElement; at && !one.bounds; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY)) one.bounds = at
  held = one
  down = { view, pos, x, y }
  begin(true)
  listen()
  // The press began on the picture, in the note's words: the pointer's moves pick no words on its way (the browser
  // takes a held move from a picture whose drag was refused for a selection), until the button is let go.
  window.addEventListener('mousemove', calm, true)
  window.addEventListener('pointerup', calmed, true)
  window.addEventListener('pointercancel', calmed, true)
  window.addEventListener('pointerdown', calmed, true)
  point(one)
  return true
}
/**
 * Only while that same press is held. A picture's drag begun by the system ends with no release heard here at times
 * (the button let go while the browser still held the drag); left listening, every later move was refused, and the
 * next picture taken by its body never began to be carried (crowd, 18 Dec: the creature's picture and Mnemosyne's
 * painting “did not lift”, no drag start at all). A move with no button down, or a new press, ends it.
 */
const calm = (event: MouseEvent): void => {
  if (!(event.buttons & 1)) return calmed()
  event.preventDefault()
  // Nor does the note hear them, as during a grip's carry (whose press keeps every mouse event from it): its grip went
  // on following the pointer under the picture in hand and was left standing where the picture had been, over the
  // words that rose into its place (crowd, 18 Dec: the grip on “Paradise Lost” after the creature's picture moved down).
  event.stopPropagation()
}
function calmed(): void {
  window.removeEventListener('mousemove', calm, true)
  window.removeEventListener('pointerup', calmed, true)
  window.removeEventListener('pointercancel', calmed, true)
  window.removeEventListener('pointerdown', calmed, true)
}

/** What a picture is in hand as: itself as the note shows it, at the size it stands at, held where it was taken. */
function selfOf(one: Held, x: number, y: number): Self | null {
  const img = one.nodes.length === 1 && one.nodes[0].type.name === 'image' && one.me instanceof HTMLImageElement ? one.me : null
  // The very file the note shows, by the name the note gives it.
  const src = img?.getAttribute('src') || img?.currentSrc
  const box = img?.getBoundingClientRect()
  if (!img || !src || !box?.width || !box.height || !img.offsetWidth || !img.offsetHeight) return null
  // Its laid-out size (a lean under the pointer never counted in), never drawn down: a tall painting made smaller in
  // hand shrank under the pointer at the lift and grew back at the drop, the half-size copy over again (the lead's run,
  // 17 Dec: 345 by 700 in hand for a painting 355 by 720 in the note). Where it will land is the line, drawn over it.
  const [width, height] = [img.offsetWidth, img.offsetHeight]
  const into = (at: number, from: number, over: number, size: number): number => Math.min(Math.max((at - from) / over, 0), 1) * size
  const look = getComputedStyle(img)
  return {
    src, width, height, dx: into(x, box.left, box.width, width), dy: into(y, box.top, box.height, height),
    // Its print's frame too (the postcard's margin and paper round a picture, main.css), so what is in hand is the
    // picture as the note shows it, not the bare painting; its resting shadow gives way to the lift's.
    look: {
      borderRadius: look.borderRadius, objectFit: look.objectFit as React.CSSProperties['objectFit'], objectPosition: look.objectPosition,
      padding: look.padding, backgroundColor: look.backgroundColor, boxSizing: 'border-box',
      filter: look.filter === 'none' ? undefined : look.filter, rotate: look.rotate === 'none' ? undefined : look.rotate, scale: look.scale === 'none' ? undefined : look.scale,
      // A taped print's card and tape (image/picture-turned.css).
      ...(img.dataset.print === undefined ? {} : { background: look.background, border: look.border, borderImage: look.borderImage })
    }
  }
}

/** Past the window's edge: all home, the block in sight again, nothing heard, and the system's drag takes the real file. */
function handOver(one: Held, pos: number): void {
  const { view, out } = one
  // It does not glide home from the hand: what was in hand is the system's now, and its own stands in its place at once.
  end(false, false, false)
  calmed()
  if (view.isDestroyed || !out) return
  // Brought back over its note, the system's drag is carried as any drag from outside the window is (below); its lift
  // was heard when it was taken.
  carryAway(view, pos)
  if (away) away.heard = true
  out()
}

/* A picture or file carried by the browser's own drag, or the system's (extensions/drag-out.ts) ---------------------- */

/**
 * A drag the app does not draw: a block with no file of its own taken by its body (a link's card, an embedded note, a
 * picture on the web: the browser's own drag), and a picture or file kept in the app once it has left the window
 * (`handOver`: the system's drag, with the real file) and is brought back in. Over its own note the blocks make way
 * for it as for the grip's carry, the room with its line, a tick a place, its own place the band, and let go there it
 * moves, one step for ⌘Z. Out of the window everything is at home again, the block back in sight; brought back in, the
 * room opens again. What is in hand is the browser's or the Mac's to draw.
 */
let away: { view: EditorView; pos: number; heard: boolean; landed: boolean; x: number; y: number } | null = null
const AWAY = ['dragover', 'drop', 'dragleave', 'dragend', 'pointerdown', 'pointermove'] as const
const IN_NOTE = ['dragenter', 'dragover', 'drop'] as const
export function carryAway(view: EditorView, pos: number): void {
  forget()
  away = { view, pos, heard: false, landed: false, x: NaN, y: NaN }
  for (const kind of AWAY) window.addEventListener(kind, heardAway, true)
  for (const kind of IN_NOTE) view.dom.addEventListener(kind, inNote, true)
}
/** The drag is over: ended, or the pointer is pressed or moves with no button held (the system's drag says no more). */
function forget(): void {
  const was = away
  if (!was) return
  away = null
  for (const kind of AWAY) window.removeEventListener(kind, heardAway, true)
  for (const kind of IN_NOTE) was.view.dom.removeEventListener(kind, inNote, true)
  if (held?.away) end(false, false)
}
/** Inside its own note the carry answers alone: the editor's drop line and drop never hear it (its edge scroll, round the note, does). */
const inNote = (event: Event): void => event.stopImmediatePropagation()
function heardAway(event: Event): void {
  const now = away
  if (!now) return
  if (event instanceof PointerEvent) return void ((event.type === 'pointerdown' || !event.buttons) && forget())
  const drag = event as DragEvent
  if (drag.type === 'dragend') return forget()
  // Out of the window: all home, the block in sight again, nothing heard (it may be landing in another app).
  if (drag.type === 'dragleave') return void (!drag.relatedTarget && held?.away && end(false, false))
  if (!held && drag.type === 'dragover' && !now.landed && !now.view.isDestroyed) {
    held = lift(now.view, now.pos, drag.clientX, drag.clientY, false, true)
    if (held) begin(!now.heard)
    now.heard = true
  }
  if (!held?.away) return
  // A field of its own beside the note (quick capture's “Who said it”) takes its own drops: not the note's to take there.
  const field = drag.target instanceof Element && !now.view.dom.contains(drag.target) && !!drag.target.closest('input, textarea, [contenteditable="true"]')
  // The browser says dragover again and again while the pointer rests: a rest at the note's edge is the note scrolling
  // under it, a new place the scroll brings (as the grip's carry hears it from the scroll itself).
  const still = drag.clientX === now.x && drag.clientY === now.y
  ;[now.x, now.y] = [drag.clientX, drag.clientY]
  held.x = field ? -1e4 : drag.clientX
  held.y = field ? -1e4 : drag.clientY
  if (drag.type === 'dragover') point(held, still)
  // Off its note, or beside a full row: not the note's to take, as for the grip; let go there, it is all home.
  const aim = held.aim
  const takes = !!aim && !(aim.kind === 'beside' && aim.refused)
  if (takes) drag.preventDefault()
  if (takes && drag.dataTransfer) drag.dataTransfer.dropEffect = 'move'
  if (drag.type === 'drop') (now.landed = true), end(takes, takes)
}
const up = (event: PointerEvent): void => {
  if (!held) {
    // A column's grip pressed and let go where it was: the column is picked, as a block's grip picks its block, so ⌫
    // takes it out (extensions/columns.ts) and ⌘C copies it.
    const was = down
    down = null
    stopListening()
    if (was?.column && was.view.state.doc.nodeAt(was.pos)?.type.name === 'column') {
      was.view.dispatch(was.view.state.tr.setSelection(NodeSelection.create(was.view.state.doc, was.pos)))
      was.view.focus()
      chime('tap')
    }
    return
  }
  event.preventDefault()
  swallowClick()
  end(true)
}
const cancel = (): void => end(false)
const key = (event: KeyboardEvent): void => {
  if (event.key !== 'Escape' || !held) return
  event.preventDefault()
  event.stopPropagation()
  swallowRelease()
  end(false)
}
/** The page scrolled under a still pointer (the note's own scroll at its edge): the aim is read again. */
const scrolled = (): void => void (held && point(held, true))
function stopListening(): void {
  window.removeEventListener('pointermove', move, true)
  window.removeEventListener('pointerup', up, true)
  window.removeEventListener('pointercancel', cancel, true)
  window.removeEventListener('keydown', key, true)
  window.removeEventListener('scroll', scrolled, true)
  window.removeEventListener('blur', cancel)
}

function press(event: PointerEvent): void {
  if (event.button !== 0 || event.metaKey || event.ctrlKey) return
  const target = event.target as HTMLElement | null
  const handle = target?.closest?.<HTMLElement>('.tiptap-drag-handle')
  const column = target?.closest?.('.mf-column-grip') ? gripColumn : null
  if (!handle && !column) return
  // ⇧ and the grip picks a run (its click: extensions/picked-blocks.ts), never a carry; and the press picks no words.
  if (event.shiftKey) return void event.preventDefault()
  const view = column ? column.view : viewOf(handle!)
  const pos = column ? column.pos : view ? gripped.get(view) : undefined
  qaCarry({ at: 'grip pressed', column: !!column, pos: pos ?? null, holds: view && pos !== undefined && pos >= 0 ? said(view.state.doc.nodeAt(pos)) : 'no block' })
  if (!view || pos === undefined || pos < 0) return
  // No text picked and no focus moved by the press: a press alone still clicks (the grip's menu, the +).
  event.preventDefault()
  end(false)
  down = { view, pos, x: event.clientX, y: event.clientY, column: !!column }
  listen()
}
/** The pointer and the keys of a carry, from its press (the grip) or its lift (a picture taken by its body) to its end. */
function listen(): void {
  window.addEventListener('pointermove', move, true)
  window.addEventListener('pointerup', up, true)
  window.addEventListener('pointercancel', cancel, true)
  window.addEventListener('keydown', key, true)
  window.addEventListener('scroll', scrolled, true)
  window.addEventListener('blur', cancel)
}

/* A column's own grip ---------------------------------------------------------------------------------------------- */

/** One grip, over the top of the column the pointer is in, as the block grip stands by the block it is beside. */
let columnGrip: HTMLElement | null = null
let gripColumn: { view: EditorView; pos: number; box: DOMRect } | null = null
/** The grip's height and how far it stands over the column's top (haligtree-editor.scss .mf-column-grip). */
const GRIP_TALL = 12
function overColumn(event: PointerEvent): void {
  if (held || down || event.buttons) return
  const target = event.target as HTMLElement | null
  if (target?.closest?.('.mf-column-grip')) return
  const column = target?.closest?.<HTMLElement>('.mf-column')
  // The strip the grip stands in, over the column's top and as wide as the column, is the column's too: the grip
  // stands above the column, so a pointer going straight from a line to it left the column a few px short of it, and
  // the grip went as it was reached for (the owner, 16 Dec: "weird that moving from that line to the handle. the
  // handle disappears"). The page scrolling takes the grip away, so the box read as it came still holds.
  // So are the handles of a picture in it (picture-hands.ts), which lie over the page and in no column: the grip went as
  // the pointer crossed the picture's top edge on its way there, and a column holding only a picture could not be carried (24 Dec).
  const kept = gripColumn?.box
  const foot = target?.closest?.('.mf-hands') ? kept?.bottom : kept?.top
  if (!column && kept && event.clientX >= kept.left && event.clientX <= kept.right && event.clientY >= kept.top - GRIP_TALL && event.clientY <= foot!) return
  const root = column?.closest<HTMLElement & { editor?: { view: EditorView } }>('.ProseMirror')
  const view = root?.editor?.view
  const pos = view && column ? view.posAtDOM(column, 0) - 1 : -1
  if (!view || !column || !view.editable || view.state.doc.nodeAt(pos)?.type.name !== 'column') return hideColumnGrip()
  const box = column.getBoundingClientRect()
  gripColumn = { view, pos, box }
  columnGrip ??= Object.assign(document.createElement('div'), { className: 'mf-column-grip', ariaLabel: 'Carry the column' })
  if (!columnGrip.firstChild) columnGrip.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5" cy="9" r="1"/><circle cx="12" cy="9" r="1"/><circle cx="19" cy="9" r="1"/><circle cx="5" cy="15" r="1"/><circle cx="12" cy="15" r="1"/><circle cx="19" cy="15" r="1"/></svg>'
  columnGrip.style.translate = `${Math.round(box.left + box.width / 2 - 10)}px ${Math.round(box.top - GRIP_TALL + 1)}px`
  if (!columnGrip.isConnected) document.body.append(columnGrip)
  columnGrip.hidden = false
}
function hideColumnGrip(): void {
  gripColumn = null
  if (columnGrip) columnGrip.hidden = true
}

let installed = false
/** Once for the whole page: every editor's grip carries the same way. */
export function installBlockCarry(): void {
  if (installed) return
  installed = true
  window.addEventListener('pointerdown', press, true)
  // A column's grip shows over the column the pointer is in, and goes as the page scrolls under it.
  window.addEventListener('pointermove', overColumn, { capture: true, passive: true })
  window.addEventListener('scroll', hideColumnGrip, { capture: true, passive: true })
  // The browser's own drag of the grip never starts: the carry above is the one.
  window.addEventListener('dragstart', (event) => void ((event.target as HTMLElement | null)?.closest?.('.tiptap-drag-handle') && (event.preventDefault(), event.stopPropagation())), true)
}
