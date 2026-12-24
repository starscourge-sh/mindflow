import { laidAt } from "@/lib/laid-at"
import { Extension } from "@tiptap/core"
import { NodeSelection, Plugin, PluginKey, Selection, type EditorState } from "@tiptap/pm/state"
import type { EditorView } from "@tiptap/pm/view"
import type { Node as ProseMirrorNode, ResolvedPos } from "@tiptap/pm/model"
import { DRAWN, blocksOf } from "./long-document"
import { LISTS, QUOTE, itemLines, linesIn } from "@/lib/note-size"
import { keysHere, onFront } from "@/lib/split"

/**
 * Line numbers in a note's left margin, as Obsidian draws them: one number per line a person reads as one.
 *
 * A paragraph is one however it wraps, and so is a heading, a picture, a table, a code block, a divider, a callout
 * and a whole column layout; each item of a list is one, nested ones too, and each paragraph of a quote. Empty
 * paragraphs count, as empty lines do in Obsidian. With “Relative” on they count out from the caret's line, Vim's
 * number and relativenumber together: the caret's own line shows its real number, the rest how far away they are.
 * With Vim's “Jump by line numbers” on, its counts (`4j`, `7G`) go by these same lines (`caretLine`, `lineSpan`), so a
 * jump lands where the margin says, shown or not.
 *
 * The numbers are drawn in a layer of their own beside the note, never in it: nothing is added to the note's page,
 * so ProseMirror sees no change and the words never move. Each number stands on the baseline of its block's first
 * line: its row is set in that line's own size and height, so the small number sits on the same baseline whatever
 * the font. Only the blocks that are drawn are numbered (long-document.ts draws a band of a long note): a block's
 * number comes from how many lines the blocks before it hold, kept by block and counted again only from the first
 * block a change touched, never by walking the note on each key. Moving the caret only rewrites the numbers' words.
 */

const key = new PluginKey("lineNumbers")

/**
 * Told on a note's own element when its column of numbers comes, goes or changes width, once it stands where it
 * will: whatever is placed beside the numbers (the block handle, haligtree-editor.tsx) is placed again then.
 */
export const LINES = "mf:lines"
/**
 * Said on a note's editor when its page look changed (page-looks.tsx): the Margin look gives the words another left
 * room without changing the note's width, so the numbers' column is measured again. Measured only on a change of
 * width, the column kept the margin's room after the margin was put away and stood over the words (the owner, 12 Dec).
 */
export const PAGE_LOOK = "mf:page-look"

/** Whether notes show their line numbers, and counted out from the caret's line, for every editor on the page at once (Settings, “Line numbers” and “Relative”). */
let on = true
/** Whether notes show line numbers now: a long note's first screen leaves their room before its editor is made (first-screen.tsx). */
/**
 * Where the numbers' extra room is told (`--mf-lines-extra`): the open note's whole pane, so what stands over the words
 * outside the editor (a title of its own: main.css .note-column) keeps their edge too. Told
 * to the editor's box alone, they stood left of the words by the numbers' room in a narrow pane (together-looks, 12 Dec).
 */
export const linesRoomOf = (holder: HTMLElement): HTMLElement => holder.closest<HTMLElement>("[data-open]") ?? holder
export const lineNumbersShown = (): boolean => on
let counted = false
/** Whether the numbers of the note at `dom` count out from the caret now (“Relative”, and the pane has the keys). */
export const countsFrom = (dom: Element): boolean => counted && keysHere(dom.closest("[data-pane]")?.getAttribute("data-pane") ?? null)
const views = new Set<EditorView>()
/**
 * Each note's numbers as words again (`label`), told when another pane comes to the front: “Relative” counts out from
 * the caret only in the pane with the keys. The same note open in a pane behind counted from a caret nobody was using,
 * so the two panes numbered the same lines differently (item 21, the owner, 7 Dec); behind, it shows each line's own.
 */
const relabels = new Set<() => void>()
onFront(() => relabels.forEach((one) => one()))
export function setLineNumbers(shown: boolean, relative: boolean): void {
  if (on === shown && counted === relative) return
  on = shown
  counted = relative
  for (const view of views) view.dispatch(view.state.tr.setMeta(key, true))
}

/** Which of a block's lines (from 0) holds a place, `depth` being the block's depth in the note. */
function lineWithin(node: ProseMirrorNode, $head: ResolvedPos, depth: number): number {
  if ($head.depth < depth) return 0
  const name = node.type.name
  const at = $head.index(depth)
  if (LISTS.has(name)) {
    let before = 0
    for (let i = 0; i < at && i < node.childCount; i++) before += itemLines(node.child(i))
    const item = node.maybeChild(at)
    if (!item || $head.depth <= depth) return before
    // In the item's own words, or in a list inside it.
    const inner = $head.index(depth + 1)
    let lines = 1
    for (let i = 0; i < inner && i < item.childCount; i++) if (LISTS.has(item.child(i).type.name)) lines += linesIn(item.child(i))
    const child = item.maybeChild(inner)
    return child && LISTS.has(child.type.name) && $head.depth > depth + 1 ? before + lines + lineWithin(child, $head, depth + 2) : before
  }
  if (name === QUOTE) {
    let before = 0
    for (let i = 0; i < at && i < node.childCount; i++) before += linesIn(node.child(i))
    const child = node.maybeChild(at)
    return child && $head.depth > depth ? before + lineWithin(child, $head, depth + 1) : before
  }
  return 0
}

/**
 * The line (from 1) a place in the note is on, as the margin numbers it. `before` says how many lines come before a
 * top-level block: the margin keeps them, a Vim count adds them up.
 */
export function lineOf(doc: ProseMirrorNode, pos: number, before = (index: number): number => {
  let lines = 0
  for (let i = 0; i < index; i++) lines += linesIn(doc.child(i))
  return lines
}): number {
  if (!doc.childCount) return 0
  const $at = doc.resolve(pos)
  const index = Math.min($at.index(0), doc.childCount - 1)
  return before(index) + 1 + lineWithin(doc.child(index), $at, 1)
}

/** The caret's line: a picture or a divider picked whole is its own, not the one after it. */
export const caretLine = (state: EditorState, before?: (index: number) => number): number =>
  lineOf(state.doc, state.selection instanceof NodeSelection ? state.selection.from : state.selection.head, before)

/**
 * Where line `n` (from 1) stands, from before to after what holds it: a block, a list's item (the items nested in
 * it with it) or a quote's paragraph. Past the note's end, its last line; before its start, its first.
 */
export function lineSpan(doc: ProseMirrorNode, n: number): { from: number; to: number } {
  let left = Math.max(1, n) - 1
  let pos = 0
  for (let i = 0; i < doc.childCount; i++) {
    const block = doc.child(i)
    const lines = linesIn(block)
    if (left < lines || i === doc.childCount - 1) return spanWithin(block, pos, Math.min(left, lines - 1))
    left -= lines
    pos += block.nodeSize
  }
  return { from: 0, to: doc.content.size }
}

/** Line `left` (from 0) of a block standing at `pos`, in the order `rowsOf` numbers its rows. */
function spanWithin(node: ProseMirrorNode, pos: number, left: number): { from: number; to: number } {
  const list = LISTS.has(node.type.name)
  if (!list && node.type.name !== QUOTE) return { from: pos, to: pos + node.nodeSize }
  let at = pos + 1
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i)
    // An item is its own line and then the lines of the lists inside it; a quote's child, its own lines.
    const lines = list ? itemLines(child) : linesIn(child)
    if (left < lines) {
      if (!list) return spanWithin(child, at, left)
      if (left === 0) return { from: at, to: at + child.nodeSize }
      left -= 1
      let inner = at + 1
      for (let j = 0; j < child.childCount; j++) {
        const sub = child.child(j)
        if (LISTS.has(sub.type.name)) {
          if (left < linesIn(sub)) return spanWithin(sub, inner, left)
          left -= linesIn(sub)
        }
        inner += sub.nodeSize
      }
    }
    left -= lines
    at += child.nodeSize
  }
  return { from: pos, to: pos + node.nodeSize }
}

/** ProseMirror's own record of what a piece of the page stands for. */
type Desc = { node?: ProseMirrorNode | null; dom: Node; children: Desc[] }
const descOf = (dom: Element): Desc | undefined => (dom as unknown as { pmViewDesc?: Desc }).pmViewDesc

/** The elements that carry a block's numbers, in the order of its lines. */
function rowsOf(desc: Desc, out: HTMLElement[]): void {
  const name = desc.node!.type.name
  if (LISTS.has(name)) {
    for (const item of desc.children) {
      if (!item.node) continue
      out.push(item.dom as HTMLElement)
      for (const child of item.children) if (child.node && LISTS.has(child.node.type.name)) rowsOf(child, out)
    }
  } else if (name === QUOTE) {
    const before = out.length
    for (const child of desc.children) if (child.node && !child.node.isText) rowsOf(child, out)
    if (out.length === before) out.push(desc.dom as HTMLElement)
  } else out.push(desc.dom as HTMLElement)
}

/**
 * The same rows, read from drawn elements alone: a long note's first screen has its blocks on the page before any
 * editor owns them (first-screen.tsx), and numbers them in the order `rowsOf` does.
 */
export function rowsOfElement(element: HTMLElement, out: HTMLElement[]): void {
  if (element.tagName === "UL" || element.tagName === "OL") {
    for (const item of element.children) {
      if (!(item instanceof HTMLElement) || item.tagName !== "LI") continue
      out.push(item)
      for (const inner of item.querySelectorAll<HTMLElement>(":scope > ul, :scope > ol, :scope > div > ul, :scope > div > ol")) rowsOfElement(inner, out)
    }
  } else if (element.tagName === "BLOCKQUOTE") {
    const before = out.length
    for (const child of element.children) if (child instanceof HTMLElement) rowsOfElement(child, out)
    if (out.length === before) out.push(element)
  } else out.push(element)
}

/**
 * What a row's number stands beside: the block itself, or the first thing inside one counted whole, be it words (a
 * callout, a table, a toggle's own name: numbered by its body, an open toggle had its number a line low and a shut one
 * none in sight, 22 Dec) or not. A picture that opens a column has its number at its top, as one on a line of its own
 * has: by the first words alone, two pictures side by side were numbered under their feet (22 Dec).
 */
const WORDS = "summary, .tiptap-callout-title, p, h1, h2, h3, h4, h5, h6, pre"
function firstLineIn(block: HTMLElement): HTMLElement {
  if (block.matches(`${WORDS}, li`)) return block
  const first = block.querySelector<HTMLElement>(`${WORDS}, :is(.mf-column, [data-node-view-content-react], td, th) > *`)
  return first ? firstLineIn(first) : block
}

/** Where a row's first line is set, and in what size: from the block that holds it. */
type Line = { size: string; height: string; font: string }

/** The words of each number: the caret's line its own, the others theirs or, with “Relative”, how far they are from it. */
export function labelMarks(layer: HTMLElement, marks: HTMLElement[], numbers: number[], caret: number, relative: boolean): void {
  layer.toggleAttribute("data-relative", relative)
  for (let i = 0; i < marks.length; i++) {
    const n = numbers[i]
    const words = String(relative && n !== caret ? Math.abs(n - caret) : n)
    const mark = marks[i]
    const text = mark.firstChild as HTMLElement
    if (text.textContent !== words) text.textContent = words
    mark.toggleAttribute("data-here", n === caret)
  }
}

/**
 * Each number set on its row's first line, in that line's own size and height so the small number stands on its
 * baseline: every place read first, then every number set (a number set between two readings had the browser lay the
 * page out again for the next). `top` is the note's own top, `title` its first element (set larger), `kinds` the
 * sizes read before. Shared with a long note's first screen (first-screen.tsx), which draws the same numbers in the
 * same places before its editor is made, so nothing about them is new when the editor comes.
 */
export function setMarks(marks: HTMLElement[], rows: HTMLElement[], page: HTMLElement, title: Element | null, kinds: Map<string, Line>): void {
  const places: { y: string; line: Line }[] = []
  // Read where the page lays each line, never where a slide shows it (lib/laid-at.ts).
  const top = laidAt(page).top
  for (const row of rows) {
    const first = firstLineIn(row)
    // By what holds it and what it is: a quote's or a callout's words may be set apart from the page's.
    // The note's first line is its title, set larger (haligtree-editor.scss, `p:first-child`): a kind of its own, or
    // every paragraph under it took the title's line height and its number stood half a line low.
    // A banner line, a quote's words and its credit are each set in a size of their own too: remembered as one kind
    // with the page's lines, a note that opened on a banner had every number under it 12px low (16 Dec). So is a folded
    // heading's name, by the rank its toggle's inside keeps (toggle-inside.ts), and a checklist's line from a bullet's.
    const held = first.parentElement?.tagName === "BLOCKQUOTE" ? (first.classList.contains("mf-quote-credit") ? "credit:" : "quote:") : ""
    const kind = `${row === title ? "title:" : ""}${first.hasAttribute("data-banner") ? "banner:" : ""}${first.hasAttribute("data-checked") ? "check:" : ""}${held}${first === row ? "" : `${row.tagName}.${row.className.split(" ")[0]}>`}${first.tagName}${first.nextElementSibling?.getAttribute("data-level") ?? ""}`
    let line = kinds.get(kind)
    if (!line) {
      const text = first.tagName === "LI" ? (first.querySelector<HTMLElement>("p") ?? first) : first.tagName === "PRE" ? (first.querySelector<HTMLElement>("code") ?? first) : first
      const style = getComputedStyle(text)
      line = { size: style.fontSize, height: style.lineHeight, font: style.fontFamily }
      kinds.set(kind, line)
    }
    const pad = first.tagName === "PRE" ? parseFloat(getComputedStyle(first).paddingTop) || 0 : 0
    places.push({ y: `${Math.round((laidAt(first).top - top + pad) * 100) / 100}px`, line })
  }
  places.forEach(({ y, line }, i) => {
    const mark = marks[i]
    if (mark.style.top !== y) mark.style.top = y
    if (mark.style.fontSize !== line.size) mark.style.fontSize = line.size
    if (mark.style.lineHeight !== line.height) mark.style.lineHeight = line.height
    if (mark.style.fontFamily !== line.font) mark.style.fontFamily = line.font
  })
}

/** Lines a note is numbered to at least, the room under its words to write in (the title is the first). */
const LEAST_LINES = 5

/** How many lines the margin numbers in a note, its last line's number. */
export function noteLines(doc: ProseMirrorNode): number {
  let total = 0
  doc.forEach((block) => void (total += linesIn(block)))
  return total
}

/** How many numbered lines of room each note shows under its words now, by the note's element (`emptyRoom`). */
const rooms = new WeakMap<Element, number>()

/**
 * Down from a short note's last line into the room its numbers promise under it (j, ↓, 3j): each line stepped over
 * is made a real empty line, as a press in that room makes one (lib/press-under.ts), so the caret lands on the line
 * its number says (the owner, 12 Dec: "why is 'j' not working but 'k' for up does?"). `steps`: how many lines past
 * the last one were asked for, at most the room shown. False, and nothing done, off the last line or with no room.
 */
export function downIntoRoom(view: EditorView, steps: number): boolean {
  const { state } = view
  const room = Math.min(steps, rooms.get(view.dom) ?? 0)
  if (room < 1 || !view.editable) return false
  if (caretLine(state) !== noteLines(state.doc)) return false
  const tr = state.tr
  for (let k = 0; k < room; k++) tr.insert(tr.doc.content.size, state.schema.nodes.paragraph.create())
  view.dispatch(tr.setSelection(Selection.atEnd(tr.doc)).scrollIntoView())
  return true
}

/**
 * The numbers for the lines a short note has no words in yet: as many as it lacks to reach `LEAST_LINES`, the first
 * where the next line would begin (under the Properties strip, in a note that is only its title) and each a plain line
 * under the last. Nothing is added to the note for them;
 * a press in that room begins a line there (lib/press-under.ts). A note with a page of its own under the title
 * (`mf-canvas`), a long note and one numbered in part have none.
 */
function emptyRoom(view: EditorView, rows: HTMLElement[], numbers: number[], band: [number, number] | null): { lines: number; from: number; line: Line } {
  const none = { lines: 0, from: 0, line: { size: "", height: "", font: "" } }
  const last = rows.at(-1)
  if (!last || band || view.dom.classList.contains("mf-canvas") || view.dom.hasAttribute("data-long")) return none
  const lines = Math.max(0, LEAST_LINES - (numbers.at(-1) ?? 0))
  if (!lines) return none
  // The strip is no line, so it is in no row: numbered from the title's own foot, “2” to “5” ran down beside the
  // properties as if they were the note's lines, each a title's height apart (22 Dec).
  const after = last.nextElementSibling
  const strip = after instanceof HTMLElement && after.classList.contains("mf-property-holder") && after.offsetHeight ? after : null
  const above = strip ?? last
  const gap = parseFloat(getComputedStyle(strip?.firstElementChild ?? last).marginBottom) || 0
  // A line begun there is a plain one (paragraph-node.scss: 1.6 of the note's own size), whatever the last one is.
  const { fontSize, fontFamily } = getComputedStyle(view.dom)
  return { lines, from: laidAt(above).top + above.offsetHeight - laidAt(view.dom).top + gap, line: { size: fontSize, height: `${parseFloat(fontSize) * 1.6}px`, font: fontFamily } }
}

/** One number's element, as the column of numbers holds it. */
export function newMark(): HTMLElement {
  const mark = document.createElement("div")
  mark.className = "mf-line"
  mark.append(document.createElement("span"))
  return mark
}

/**
 * The drawn blocks of each long note, by its element. ProseMirror makes every plugin's view again when a plugin is
 * added to an open note or taken from it (it happens in a note's first second): the band it drew does not move
 * then, so it says nothing, and a gutter made again starts from what the last one was told.
 */
const bands = new WeakMap<Element, [number, number] | null>()

/**
 * The column a gutter leaves to the one made in its place, by the note's element. Each plugin added to an open note
 * (its menus, Proofread) makes every plugin's view again: the column taken off the page then, and set again only
 * after the browser laid the note out, the note stood a frame without its numbers as it came on show. The column
 * stays where it stands instead, numbers and room as they were, its blocks still watched (`sizes`), and the new
 * gutter places it again.
 */
type Column = { layer: HTMLDivElement; marks: HTMLElement[]; extra: number; standing: boolean; watched: Set<HTMLElement>; fresh: Set<Element> }
const columns = new WeakMap<Element, Column>()

/**
 * One watcher of sizes for every gutter, each element told to the gutter that watches it. Made with the first note
 * and kept, so the browser asks it before any watcher made since: a gutter made again in the middle of a frame (a
 * menu added to the note) with a watcher of its own was asked after those, and what they read in that frame had
 * the numbers where the lines had been.
 */
const owners = new WeakMap<Element, (entries: ResizeObserverEntry[]) => void>()
let watcher: ResizeObserver | null = null
const sizes = (): ResizeObserver =>
  (watcher ??= new ResizeObserver((entries) => {
    const told = new Map<(entries: ResizeObserverEntry[]) => void, ResizeObserverEntry[]>()
    for (const entry of entries) {
      const owner = owners.get(entry.target)
      if (owner) (told.get(owner) ?? told.set(owner, []).get(owner)!).push(entry)
    }
    for (const [owner, mine] of told) owner(mine)
  }))

function gutter(view: EditorView): { update: (view: EditorView, previous: EditorState) => void; destroy: () => void } {
  const kept = columns.get(view.dom)
  columns.delete(view.dom)
  const layer = kept?.layer ?? document.createElement("div")
  layer.className = "mf-lines"
  layer.setAttribute("aria-hidden", "true")
  // Lines before each top-level block: [i] is how many come before block i, good up to its length.
  let doc = view.state.doc
  let before = [0]
  const linesBefore = (index: number): number => {
    while (before.length <= index) before.push(before[before.length - 1] + linesIn(doc.child(before.length - 1)))
    return before[index]
  }
  // The drawn blocks of a long note, as places among the note's elements; null: every block is drawn.
  let band: [number, number] | null = bands.get(view.dom) ?? null
  // The numbered elements drawn, and each one's number.
  let rows: HTMLElement[] = []
  let numbers: number[] = []
  let marks: HTMLElement[] = kept?.marks ?? []
  // What the editor draws between blocks that is no block (a widget), watched with the rows.
  let widgets: HTMLElement[] = []
  let caret = 0
  let relative = false
  // Each kind of first line's size, read once per size of the note's words.
  const kinds = new Map<string, Line>()
  let em = ""
  let sized = false
  let frame = 0
  let total = 0

  // Never in the quiet room: writing, not code, and with Vim's relative count the lines read 7, 6, 5 ... 1, 8 down the
  // page (the owner, 6 Dec, "...?"). A journal's page has no numbers at all: its kind leaves them out (lib/editor-kinds.ts).
  // A page only to read (locked, or an older version of it) has them as it does when written in: gone there, their room
  // went with them, and every line stepped 23px to the left as the note was locked or its history opened (24 Dec).
  const shown = (): boolean => on && !view.dom.closest("[data-room]")
  // Counted out from the caret only in the pane with the keys (`relabels`); everywhere outside the panes, as set.
  const countsHere = (): boolean => countsFrom(view.dom)
  const relabel = (): void => void (!frame && marks.length && countsHere() !== relative && label())
  relabels.add(relabel)

  /** Which blocks are numbered and with what, from the note and what is drawn of it: nothing is measured here. */
  const collect = (): void => {
    rows = []
    numbers = []
    // A long note is numbered once it has said which of its blocks are drawn.
    if (!shown() || (!band && view.dom.hasAttribute("data-long"))) return
    const all = blocksOf(view)
    const from = band ? band[0] : 0
    const to = band ? Math.min(band[1], all.length - 1) : all.length - 1
    let index = -1
    for (let i = from; i <= to; i++) {
      const element = all[i] as HTMLElement
      const desc = descOf(element)
      if (!desc?.node) continue
      // The first block drawn: its place in the note, once; the rest follow it.
      index = index < 0 ? doc.resolve((desc as unknown as { posBefore: number }).posBefore).index(0) : index + 1
      if (element.hasAttribute("data-off") || element.classList.contains("mf-fold-hidden") || element.classList.contains("mf-tags-twice")) continue
      const first = linesBefore(index) + 1
      const start = rows.length
      rowsOf(desc, rows)
      for (let line = start; line < rows.length; line++) numbers.push(first + line - start)
    }
  }

  /** The words of each number: the caret's line its own, the others theirs or, with “Relative”, how far they are from it. */
  const label = (): void => {
    caret = caretLine(view.state, linesBefore)
    relative = countsHere()
    labelMarks(layer, marks, numbers, caret, relative)
  }

  /** Each number set on its block's first line: what is drawn is read once, after the browser has laid it out. */
  const place = (): void => {
    frame = 0
    // Read again as it is now: a block drawn by a view of its own (a task) can be made again with no change to the note.
    collect()
    if (!rows.length) {
      rooms.delete(view.dom)
      layer.replaceChildren()
      marks = []
      told(false)
      return
    }
    size()
    // The room a short note keeps under its words, numbered as its lines are (the owner, 7 and 11 Dec: "at least 5
    // lines ... so the room shows as lines, numbered as the page's other lines are"). Read before anything is set.
    const room = emptyRoom(view, rows, numbers, band)
    rooms.set(view.dom, room.lines)
    const wanted = rows.length + room.lines
    while (marks.length < wanted) {
      const mark = newMark()
      layer.append(mark)
      marks.push(mark)
    }
    while (marks.length > wanted) marks.pop()!.remove()
    for (let k = 0; k < room.lines; k++) numbers.push(numbers[rows.length - 1] + 1 + k)
    // Each numbered block watched for its size: one that grows a line moves those under it, and one made again by
    // its own view (a task, as the style or Vim changes) is told by the old one going to nothing.
    // And what the editor draws between blocks that is no block (a widget: the Properties strip under the title):
    // it growing moves every block under it without any of them changing size, and the note itself keeps its least
    // height, so nothing else is told; its numbers stood a frame where the lines had been.
    const between = (widgets = [...view.dom.children].filter((one): one is HTMLElement => one instanceof HTMLElement && !descOf(one)?.node))
    const now = new Set([...rows, ...between])
    for (const row of watched) if (!now.has(row)) (resized.unobserve(row), watched.delete(row), fresh.delete(row))
    // A widget's first report is heard too: its holder is made afresh each time the editor places it (property-lines.ts),
    // so a strip grown as it was placed again is told only by that first report.
    for (const row of rows) if (!watched.has(row)) (resized.observe(row), watched.add(row), fresh.add(row))
    for (const one of between) if (!watched.has(one)) (resized.observe(one), watched.add(one))
    setMarks(marks, rows, view.dom, view.dom.firstElementChild, kinds)
    for (let k = 0; k < room.lines; k++) {
      const mark = marks[rows.length + k]
      const line = kinds.get("P") ?? room.line
      mark.style.top = `${Math.round((room.from + k * parseFloat(line.height)) * 100) / 100}px`
      mark.style.fontSize = line.size
      mark.style.lineHeight = line.height
      mark.style.fontFamily = line.font
    }
    label()
    told(true)
  }

  // The layer in place (last in the note's scroller, after what a long note keeps at its ends, laid at the note's own
  // top) and the note's own size of words and left room, read again only when the note changed size or a font
  // arrived. Done where the numbers are first asked for, in the same breath as the words they stand beside, never a
  // frame after: the room given then narrowed the words, every line under it moved down, and a press made on the
  // first screen landed lines above where it was aimed (qa/long-note-press-early.mjs, 15 Nov 2026).
  const size = (): void => {
    if (!layer.isConnected) view.dom.parentElement?.append(layer)
    if (sized || !layer.isConnected) return
    sized = true
    roomy()
    const look = getComputedStyle(view.dom)
    if (look.fontSize !== em) (kinds.clear(), (em = look.fontSize))
    if (layer.style.getPropertyValue("--mf-lines-pad") !== look.paddingLeft) layer.style.setProperty("--mf-lines-pad", look.paddingLeft)
  }

  // Room for the column and the slim grip beside it inside what holds the note. Beside a list a note's pane leaves
  // 81px left of its words: enough for two digits, and a note of a hundred lines or more had its grip cut off at
  // the pane's edge. The note's left room grows by what is missing then, the gutter's own room, and by nothing where
  // there is enough; it goes back when the numbers go.
  let extra = kept?.extra ?? 0
  const roomy = (): void => {
    const holder = view.dom.closest<HTMLElement>(".haligtree-editor-wrapper")
    if (!holder || !layer.isConnected) return
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    // The fold arrow's room, the column, 4px, the grip where the note has one, and 2px from the edge. Whether it has
    // one is the holder's own say, drawn with it (`has-handles`): the grip itself joins the holder only once its plugin
    // is registered, in an effect after the note is made, so asked of the grip the room was counted without it, and
    // a font arriving or the pane's width settling counted it again with it: the Week page's words stepped 29px
    // right a beat after they were drawn (qa/no-flash.mjs, 19 Nov 2026).
    const grip = holder.classList.contains("has-handles") ? 4 + 1.5 * rem : 0
    const column = layer.getBoundingClientRect().width
    const need = 1.75 * rem + column + grip + 2
    // How far left of the words the + and grip stand past the numbers (haligtree-editor.tsx `clearOfLines`: the
    // numbers' room, 4px, the full handle).
    const reach = Math.ceil(1.75 * rem + column + 2 + 4 + 3 * rem + 3)
    // Every place read before anything is written: a place read after a write had the browser lay the page out again.
    // (The note's left edge is where it is whatever room it gives inside.)
    const edge = view.dom.getBoundingClientRect().left - holder.getBoundingClientRect().left
    // The stylesheet's own room, read with the room given here taken off: it is another at another width of pane
    // (a narrow note's is smaller), and the room given at the last width is no part of it. A style read, not a place.
    if (extra) view.dom.style.paddingLeft = ""
    const base = parseFloat(getComputedStyle(view.dom).paddingLeft) || 0
    const have = edge + base
    extra = Math.max(0, Math.ceil(need - have))
    view.dom.style.paddingLeft = extra ? `${base + extra}px` : ""
    // Told to the holder too, so what sits under the words (a note's foot, main.css .note-pane .page-narrow) moves
    // its left edge with them and keeps one column.
    linesRoomOf(holder).style.setProperty("--mf-lines-extra", `${extra}px`)
    // And where the grip stands: a note in the margin room keeps clear of it, not of the stylesheet's 4.75rem, which
    // numbers do not widen on a wide page, so a note there came within 4px of the grip (page-looks.css, editor walk).
    linesRoomOf(holder).style.setProperty("--mf-lines-grip", `${reach}px`)
  }

  // Whether the column stands, as last told (`LINES`): told again only when it comes, goes or changes width.
  let standing = kept?.standing ?? false
  const told = (now: boolean, wider = false): void => {
    if (now === standing && !wider) return
    standing = now
    view.dom.dispatchEvent(new CustomEvent(LINES))
  }

  const schedule = (): void => {
    if (!frame) frame = requestAnimationFrame(place)
  }

  // How many digits the note's last number has, for the column's width.
  const count = (): void => {
    const lines = linesBefore(doc.childCount)
    if (lines === total) return
    total = lines
    const digits = String(Math.max(2, String(lines).length))
    if (layer.style.getPropertyValue("--mf-line-digits") === digits) return
    layer.style.setProperty("--mf-line-digits", digits)
    // One more digit: the column grew to the left, its room is looked at again, and what stands beside it moves.
    sized = false
    if (rows.length) schedule()
    if (standing) told(true, true)
  }

  const redraw = (): void => {
    collect()
    if (!rows.length) {
      cancelAnimationFrame(frame)
      frame = 0
      layer.replaceChildren()
      marks = []
      layer.remove()
      for (const row of watched) resized.unobserve(row)
      watched.clear()
      fresh.clear()
      // The room given for the numbers goes with them.
      if (extra) ((extra = 0), (view.dom.style.paddingLeft = ""), (sized = false))
      const holder = view.dom.closest<HTMLElement>(".haligtree-editor-wrapper")
      if (holder) for (const one of ["--mf-lines-extra", "--mf-lines-grip"]) linesRoomOf(holder).style.removeProperty(one)
      told(false)
      return
    }
    // The column's width counted now, before the frame the numbers are drawn in. Counted later, when the page had
    // nothing else to do, the column grew from two digits to the note's own after the first screen, the note's left
    // room grew with it, and every word moved under a press made then (qa/long-note-press-early.mjs, 15 Nov 2026).
    // Each block's lines are kept (`counts`, `before`), so after a change this walks only from the change on.
    count()
    size()
    schedule()
  }

  // Told in the middle of the note's own update, before its page is drawn: only noted, and read when it is.
  const drawn = (event: Event): void => {
    band = (event as CustomEvent<[number, number] | null>).detail
    bands.set(view.dom, band)
    if (shown()) schedule()
  }
  // A block just watched reports its size once at once: it was placed in the same breath, so that report is let
  // pass (it placed every number a second time, each time a long note's drawn blocks moved). The note's own
  // element changing size has its size of words and room read again.
  const fresh = kept?.fresh ?? new Set<Element>()
  let width = -1
  const heard = (entries: ResizeObserverEntry[]): void => {
    let moved = false
    for (const entry of entries) {
      // The note's own element widened or narrowed (first laid out on the page, or the window or pane changed): its
      // room is given here, after the browser laid it out and before it paints, so no frame ever shows its words
      // without it. Only grown taller or shorter (words coming in), its room stays as it is: read again then (its
      // room taken off and the note laid out again without it), a long paste coming in a stretch at a time had the
      // whole note laid out twice over for each stretch.
      if (entry.target === view.dom) {
        const wide = entry.borderBoxSize[0]?.inlineSize ?? entry.contentRect.width
        moved = true
        if (wide !== width) ((width = wide), (sized = false), rows.length && size())
      } else if (!fresh.delete(entry.target)) moved = true
    }
    // Placed now, after the browser laid the blocks out and before it paints them: placed a frame later, the numbers
    // stood one frame where the blocks had been (a gem's Properties coming in above its words left "2" 59px high).
    if (moved && rows.length) (cancelAnimationFrame(frame), place())
  }
  const resized = {
    observe: (one: Element, options?: ResizeObserverOptions): void => (owners.set(one, heard), sizes().observe(one, options)),
    unobserve: (one: Element): void => void (owners.get(one) === heard && (owners.delete(one), sizes().unobserve(one))),
  }
  const watched = kept?.watched ?? new Set<HTMLElement>()
  // Its outer box only: the room given inside it changes its inner size, which would be told again at once. Taken
  // over from the gutter before it, what that one watched is told here from now on, never watched afresh.
  if (kept) for (const one of [view.dom, ...watched]) owners.set(one, heard)
  else resized.observe(view.dom, { box: "border-box" })
  const fonts = (): void => void (kinds.clear(), (em = ""), (sized = false), rows.length && schedule())
  // The page's look changed (page-looks.tsx, told in the draw that changed it): measured in the numbers' own frame, which
  // gives the room before that frame is painted. Measured at once, it made the window lay out the whole draw in the
  // middle of it: 25 ms of a let-go whose next note opened (19 Dec plain profile).
  const relook = (): void => void ((sized = false), rows.length && schedule())
  document.fonts.addEventListener("loadingdone", fonts)
  view.dom.addEventListener(DRAWN, drawn)
  view.dom.addEventListener(PAGE_LOOK, relook)
  views.add(view)
  redraw()

  return {
    update: (view, previous) => {
      if (view.state.doc !== doc) {
        const changed = view.state.doc.content.findDiffStart(doc.content)
        doc = view.state.doc
        if (changed !== null) before.length = Math.min(before.length, doc.resolve(Math.min(changed, doc.content.size)).index(0) + 1)
        return redraw()
      }
      // Switched on or off (Settings), or the note locked or unlocked; or a block made again by its own view (a
      // task, as Vim's line comes or goes): numbered and set again. A glance at each row, nothing laid out.
      if (!!rows.length !== shown() || (!rows.length && shown()) || rows.some((row) => !row.isConnected) || widgets.some((one) => !one.isConnected)) return redraw()
      // Only the caret moved, or “Relative” was switched: the words of the numbers, nothing measured.
      if ((!view.state.selection.eq(previous.selection) || countsHere() !== relative) && !frame && marks.length) label()
    },
    destroy: () => {
      cancelAnimationFrame(frame)
      relabels.delete(relabel)
      document.fonts.removeEventListener("loadingdone", fonts)
      view.dom.removeEventListener(DRAWN, drawn)
      view.dom.removeEventListener(PAGE_LOOK, relook)
      views.delete(view)
      before = [0]
      // Made again in its place (the note still says which editor it is: TipTap takes that away only as the note
      // itself goes): the column is left standing for the next gutter. The note going: the column goes with it.
      if ((view.dom as { editor?: unknown }).editor) return void columns.set(view.dom, { layer, marks, extra, standing, watched, fresh })
      layer.remove()
      for (const row of watched) resized.unobserve(row)
      resized.unobserve(view.dom)
    },
  }
}

/** Line numbers beside a note's words, while Settings' “Line numbers” is on and the note can be written in. */
export const LineNumbers = Extension.create({
  name: "lineNumbers",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        props: {
          // Marked for the stylesheet: a narrow note's margin then makes room for the numbers and the grip beside them.
          attributes: (): Record<string, string> => (on ? { "data-lines": "" } : {}),
          // ↓ on a short note's last line steps into the numbered room under it, as Vim's j does (vim-mode.ts).
          handleKeyDown: (view, event) =>
            event.key === "ArrowDown" && !event.shiftKey && !event.metaKey && !event.altKey && !event.ctrlKey && !event.isComposing &&
            view.state.selection.empty && view.endOfTextblock("down") && downIntoRoom(view, 1),
        },
        view: (view) => gutter(view),
      }),
    ]
  },
})
