import { laidAt, slideOf, slidesHeard } from "@/lib/laid-at"
import { oneCredit } from "@/lib/one-credit"
import { Extension, Mark, type Editor, type JSONContent } from "@tiptap/core"
import type { Node as PMNode } from "@tiptap/pm/model"
import { Plugin, PluginKey, Selection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state"
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view"

import { onlyWordsChanged } from "@/lib/tiptap-utils"
import { attributesOnly, restoring } from "@/lib/undo-exact"
import { WORD_MARK, newNoteId, notesIn, tiedKept, tiedOnOpen, untie, wordAround } from "@/lib/margin-words"
import { PAGE_LOOK } from "./line-numbers"
import { vimPluginKey } from "./vim-mode"
import { openWordsField, type WordsField } from "./words-field"

/**
 * Notes of your own in the page's margin, as written beside a commonplace book's lines (item 109). A note is an
 * attribute of its block, so it goes where the block goes: dragged, copied, folded or pushed down by what is written
 * above it. A note is asked for beside a top-level block that is one box of words (a quote, a heading, a line) or
 * beside one item of a list, at any depth; wherever a block carrying one ends up (a noted line turned into a list, a
 * quote, a callout), it is still drawn, and `rescued` keeps it with its words through joins and splits.
 * A note stands in the room already beside the page's column where the window has it (page-looks.css), level with
 * its block's first line; with the “Margin” look on, in the column that look draws; on a page with neither, it is a
 * small mark by its block, opened on a click. Asking for a note never turns a look on: the page stays where it is
 * (the owner, 16 Dec: the page jumped 200px right and a rule ran down it, "clicking on margin note was so ugly").
 * At rest a note is plain words; entered, it is written in the app's one editor (words-field.ts), Vim and all.
 */
const MARGINABLE = ["paragraph", "heading", "blockquote", "bulletList", "orderedList", "taskList"]
const LISTS = ["bulletList", "orderedList", "taskList"]
/** A list's items carry notes of their own, at any depth: a note stands beside the item you clicked beside, not the list's first. */
const ITEMS = ["listItem", "taskItem"]
/**
 * Every kind that can hold a note. Wherever a block holding one ends up, its note is drawn. Code and a toggle among
 * them: a noted line turned into either lost its note, and turned back it was gone (editor-stress, 17 Dec).
 */
const NOTED = new Set([...MARGINABLE, ...ITEMS, "codeBlock", "details"])
/** Blocks laid side by side (/column): a note inside them is kept but neither drawn nor offered. */
const SIDE_BY_SIDE = new Set(["columns", "column"])

/**
 * The note being written: a number is a block's own note (its place), a string a note tied to words (its id; lib/
 * margin-words.ts). `pending` is the words a note being written is tied to before it has any words of its own, or
 * while they are emptied: tied only once it says something, so asking for one and leaving it empty changes nothing.
 * `visit` counts the times a note was entered, so the view knows a new one from the same one still open.
 */
type Target = number | string
type Pending = { id: string; from: number; to: number }
type State = { editing: Target | null; pending: Pending | null; visit: number; set: DecorationSet; count: number }
type Meta = { to: Target | null; pending?: Pending | null }
const key = new PluginKey<State>("marginNotes")

/** The note being written in each editor: its small editor, and where its block is now. */
const writing = new WeakMap<EditorView, { field: WordsField; which: () => Target | null }>()
/** Each such note's widget, so its small editor goes when the widget does. */
const fields = new WeakMap<HTMLElement, { field: WordsField; view: EditorView }>()
/** Where the click that opened a note landed in its words: the caret starts there. */
let clicked: { x: number; y: number } | null = null

/**
 * A block's first line of words: its note's widget goes inside that line, as it always has in a paragraph. `drop` is
 * how many levels down the line is (0: the block is the line). Put straight inside a quote or a list instead, the widget became the block's first child: the
 * real first line was no longer `:first-child`, so the paragraph rule gave it the 20px it gives every later paragraph
 * (paragraph-node.scss, `p:not(:first-child)`, which outweighs `blockquote p { margin-top: 0 }`), and opening a note
 * beside a quote pushed the quote's words and every line after it down (the owner, 16 Dec: "notice how clicking on it
 * seem to push content down"). A block that opens on no words (a quote that starts with a picture, or with code,
 * whose box would cut the note off) keeps the widget as its own first child.
 */
function firstLine(node: PMNode, pos: number): { pos: number; node: PMNode; drop: number } {
  let line = node
  let at = pos
  let drop = 0
  while (!line.isTextblock && line.firstChild) {
    line = line.firstChild
    at += 1
    drop += 1
  }
  return line.isTextblock && !line.type.spec.code ? { pos: at, node: line, drop } : { pos, node, drop: 0 }
}

/** Can a note be written in this editor? Not in a locked one, nor in a one-line or plain field (a note's own small editor is one). */
const writable = (view: EditorView): boolean => view.editable && !view.dom.matches(".is-line, .is-plain")

/**
 * Go into the note of the block at `pos`, a new one if it has none. A note already being written elsewhere on the page
 * is kept first: it is taken away as this one opens, and its words went with it.
 */
function enter(view: EditorView, target: Target, at: { x: number; y: number } | null = null, pending: Pending | null = null): void {
  if (!writable(view)) return
  const open = writing.get(view)
  const now = key.getState(view.state)?.editing
  const from = open && now != null && now !== target ? open.which() : null
  if (open && from != null) leave(view, from, open.field.text(), false, false)
  clicked = at
  if (from == null) came.set(view, { from: view.state.selection.from, to: view.state.selection.to, focused: view.hasFocus() })
  // A note tied to words is entered with its words' place, so it can be drawn while it says nothing.
  const runs = typeof target === "string" ? notesIn(view.state.doc).get(target) : null
  const held = pending ? { ...pending, id: String(target) } : runs?.[0] ? { id: target as string, from: runs[0].from, to: runs[0].to } : null
  view.dispatch(view.state.tr.setMeta(key, { to: target, pending: held } satisfies Meta))
}
/**
 * Where the caret was, and whether the page had the keys, as a note was gone into: put back as it was on the way out.
 * Put at the end of the note's own line instead, a click in the margin then Esc moved the caret into a line it was
 * never in and gave the page the keys, and the page moved under the pointer: all of it 92px, the line below the one
 * clicked beside 28px less (editor-stress crowd, 18 Dec: The creature's three books, beside “gives him Milton”).
 */
const came = new WeakMap<EditorView, { from: number; to: number; focused: boolean }>()

/**
 * Write a margin note beside the block at `pos`, or go back into the one there. Tied to words: the words picked, when
 * they are in one line of the block; else the first word of the row the caret is on, when it is in the block; else the
 * block's first word. A note already on that word is gone back into. A block with a note of its own from before (a
 * line with no words, code) goes back into that.
 */
export function startMarginNote(editor: Editor, pos: number): void {
  const { view, state } = editor
  const node = state.doc.nodeAt(pos)
  if (!node) return
  if (node.attrs.margin) return enter(view, pos)
  const { selection } = state
  const inside = selection.from > pos && selection.to < pos + node.nodeSize
  const type = state.schema.marks[WORD_MARK]
  if (inside && !selection.empty && selection.$from.sameParent(selection.$to) && selection.$from.parent.type.allowsMarkType(type) && state.doc.textBetween(selection.from, selection.to).trim())
    return enter(view, newNoteId(), null, { id: "", from: selection.from, to: selection.to })
  const at = inside && selection.empty ? rowStart(view, selection.from) : firstLine(node, pos).pos + 1
  tieAt(view, pos, at)
}

/** The first place of the row of words `pos` is on, as the page draws it (a line wrapped in three is three rows). */
function rowStart(view: EditorView, pos: number): number {
  try {
    const $at = view.state.doc.resolve(pos)
    const line = view.nodeDOM($at.before()) as HTMLElement | null
    const box = line?.getBoundingClientRect()
    const row = view.coordsAtPos(pos)
    const found = box ? view.posAtCoords({ left: box.left + 1, top: (row.top + row.bottom) / 2 }) : null
    return found && found.pos >= $at.start() && found.pos <= $at.end() ? found.pos : pos
  } catch {
    return pos
  }
}

/** A note on the word at `at` (that row's first), in the block at `pos`: the one already there, else a new one. */
function tieAt(view: EditorView, pos: number, at: number): void {
  const { state } = view
  const node = state.doc.nodeAt(pos)
  const type = state.schema.marks[WORD_MARK]
  const word = node && at > pos && at < pos + node.nodeSize ? wordAround(state.doc, at, type) : null
  if (!word) return enter(view, pos)
  const had = state.doc.resolve(word.from + 1).marks().find((one) => one.type === type)
  if (had?.attrs.id) return enter(view, had.attrs.id as string)
  enter(view, newNoteId(), null, { id: "", ...word })
}

/**
 * What a note asked for at `pos` is written beside. A note already standing beside that line is the one gone into: the
 * line's own, or that of a block the line opens (a noted list's first item; a noted line since put in a list, a quote
 * or a callout), so two notes are never asked for at one level. Else the list item there (the innermost, at any
 * depth), else the top-level block, where that is one box of words. Null beside anything else (a picture, a table,
 * code, a callout, columns): nothing is offered there, by the hint, a click or a key.
 */
export function marginTarget(state: EditorState, pos: number): { pos: number; text: string | null } | null {
  const $pos = state.doc.resolve(Math.min(Math.max(pos, 0), state.doc.content.size))
  if ($pos.depth < 1) return null
  // Side by side, no note is offered, even beside a block that brought one in: it is kept, hidden, until the block
  // stands on its own line again (the owner, 17 Dec). `decorate` leaves columns out.
  for (let depth = $pos.depth; depth >= 1; depth -= 1) if (SIDE_BY_SIDE.has($pos.node(depth).type.name)) return null
  let opens = $pos.parent.isTextblock
  for (let depth = $pos.depth; opens && depth >= 1; depth -= 1) {
    const node = $pos.node(depth)
    if (NOTED.has(node.type.name) && node.attrs.margin) return { pos: $pos.before(depth), text: node.attrs.margin as string }
    opens = $pos.index(depth - 1) === 0
  }
  if (!MARGINABLE.includes($pos.node(1).type.name)) return null
  for (let depth = $pos.depth; depth > 1; depth -= 1) {
    const node = $pos.node(depth)
    if (ITEMS.includes(node.type.name)) return { pos: $pos.before(depth), text: (node.attrs.margin as string | null) ?? null }
  }
  return { pos: $pos.before(1), text: ($pos.node(1).attrs.margin as string | null) ?? null }
}

/** Can a margin note be asked for in this editor (⌥⌘M, the grip's menu, the “/” menu)? Wherever notes are drawn and can be written: every editor but a locked one, a one-line one and a plain field. */
export const takesMarginNotes = (editor: Editor): boolean => writable(editor.view)

/** A note's words as they are kept: no spaces left at a line's end, none round the whole; an empty note is no note. */
const kept = (text: string): string | null => text.replace(/[ \t]+\n/g, "\n").trim() || null

/**
 * Leave the note: its words are kept (an empty note goes) in one change of the page, so one ⌘Z there takes the whole
 * visit back; then the caret goes back to the block's first line. Left from Vim's normal mode inside the note, the
 * page is in normal mode too (Esc, Esc ends in normal mode, as anywhere).
 */
function leave(view: EditorView, at: Target, text: string, back: boolean, normal: boolean): void {
  const value = kept(text)
  const tr = view.state.tr.setMeta(key, { to: null } satisfies Meta)
  let end: number
  let had: string | null
  if (typeof at === "string") {
    had = notesIn(view.state.doc).get(at)?.[0]?.text || null
    end = tieWords(view.state, tr, at, value) ?? view.state.selection.from
  } else {
    const node = view.state.doc.nodeAt(at)
    if (!node) return
    had = (node.attrs.margin as string | null) ?? null
    if (value !== had) tr.setNodeAttribute(at, "margin", value)
    const line = firstLine(node, at)
    end = line.node.isTextblock ? line.pos + 1 + line.node.content.size : at + node.nodeSize - 1
  }
  const was = came.get(view)
  came.delete(view)
  if (back) {
    // Where the caret was as the note was gone into (`came`), when the visit wrote nothing (a click in the margin, then
    // Esc: nothing on the page moves) or the caret was already in the note's own line (⌥⌘M as you write: you go on
    // where you were). A note written beside another line leaves the caret in that line, at the end of the note's
    // words, or of the block's first line: put back where it was, a note written by a click beside a line, then ↵, ↓,
    // Tab or Esc, left the caret on whatever line it had been on before the click, often another one (editor walk,
    // 19 Dec). Only the note itself changed since, so its places still hold.
    const size = tr.doc.content.size
    const $end = tr.doc.resolve(Math.min(end, size))
    const inLine = !!was && $end.parent.isTextblock && was.from >= $end.start() && was.to <= $end.end()
    const put = was && was.to <= size && (value === had || inLine) ? TextSelection.between(tr.doc.resolve(was.from), tr.doc.resolve(was.to)) : null
    tr.setSelection(put ?? Selection.near(tr.doc.resolve(Math.min(end, size)), -1))
    const vim = vimPluginKey.getState(view.state)
    if (normal && vim?.enabled && vim.mode !== "normal") tr.setMeta(vimPluginKey, { mode: "normal", visualAnchor: null, visualHead: null, pendingJ: null })
  }
  view.dispatch(tr)
  if (back && (was?.focused ?? true)) view.focus()
}

/**
 * The note's words kept while it is still being written: the window lost the keys (you come back to the same note),
 * or its page was closed under it. Nothing typed is lost to a window switched away from or a tab closed in a hurry.
 * The line is drawn again round the note as its attribute changes, so the caret is put back in the note after.
 */
function keep(view: EditorView, at: Target, text: string, field: WordsField | null): void {
  if (view.isDestroyed) return
  const value = kept(text)
  if (typeof at === "string") {
    const tr = view.state.tr
    tieWords(view.state, tr, at, value)
    if (!tr.docChanged) return
    view.dispatch(tr)
    field?.focus()
    return
  }
  const node = view.state.doc.nodeAt(at)
  if (!node || value === (node.attrs.margin ?? null)) return
  view.dispatch(view.state.tr.setNodeAttribute(at, "margin", value))
  field?.focus()
}

/**
 * A note tied to words given these words of its own (none: untied, the words left plain). Its words are where it is
 * now, or, not tied yet, where it was asked for; their end is returned. Emptied while still being written, its place is
 * kept as `pending`, so it stays drawn under the writer.
 */
function tieWords(state: EditorState, tr: Transaction, id: string, value: string | null): number | null {
  const type = state.schema.marks[WORD_MARK]
  const runs = notesIn(state.doc).get(id)
  const pending = key.getState(state)?.pending
  const range = runs?.[0] ?? (pending?.id === id ? pending : null)
  if (!range) return null
  if (runs && runs[0].text === (value ?? "")) return range.to
  if (runs) untie(tr, id)
  if (value) for (const one of runs ?? [range]) tr.addMark(one.from, one.to, type.create({ id, margin: value }))
  else if (runs && key.getState(state)?.editing === id) tr.setMeta(key, { to: id, pending: { id, from: range.from, to: range.to } } satisfies Meta)
  return range.to
}

/**
 * The note in the margin. At rest: its mark and its words, plain (a book can hold hundreds). Being written: the same
 * box with the small editor in it (words-field.ts), on a page with no room beside the words as its card.
 */
function noteView(editor: Editor, view: EditorView, getPos: () => number | undefined, text: string, write: boolean, drop: number, id: string | null = null): HTMLElement {
  const wrap = document.createElement("aside")
  wrap.className = "mf-margin-note"
  wrap.setAttribute("data-margin-note", "")
  wrap.contentEditable = "false"
  // Narrow: the mark. Wide, it is hidden and the words stand in the margin (page-looks.css).
  const mark = document.createElement("button")
  mark.type = "button"
  mark.className = "mf-margin-mark"
  mark.tabIndex = -1
  mark.setAttribute("aria-label", "Margin note")
  const field = document.createElement("div")
  field.className = "mf-margin-text"
  field.textContent = text
  field.dataset.placeholder = "A note in the margin"
  field.setAttribute("role", "textbox")
  field.setAttribute("aria-label", "Margin note")
  wrap.append(mark, field)
  // Tied to words: known by its id, which the words carry (`lit`, `stack`).
  if (id) wrap.dataset.id = id
  // The note: tied to words, its id; else its block's own position, the widget standing one inside its first line,
  // `drop` levels down.
  const block = (): Target | null => {
    if (id) return id
    const at = getPos()
    return at == null ? null : at - 1 - drop
  }
  if (!write) {
    // Read at the press, never as it is drawn: a note is locked and unlocked without its margin notes being drawn
    // again, and one drawn unlocked then locked did nothing at all when pressed.
    // A press on its words or its mark goes into it, the caret where the words were pressed.
    const into = (event: MouseEvent): void => {
      const at = block()
      if (event.button !== 0 || at == null || !writable(view)) return
      event.preventDefault()
      enter(view, at, event.currentTarget === field ? { x: event.clientX, y: event.clientY } : null)
    }
    field.addEventListener("mousedown", into)
    mark.addEventListener("mousedown", into)
    // A locked page: the mark shows and hides the words, which stay as they are.
    mark.addEventListener("click", () => void (!writable(view) && wrap.toggleAttribute("data-open")))
    return wrap
  }
  wrap.setAttribute("data-writing", "")
  // A note just asked for fades in (page-looks.css); one gone back into is simply written in, where it stands.
  if (!text) wrap.setAttribute("data-fresh", "")
  // On a page with no room beside the words the note opens as its card, so there is a field to write in.
  if (!column(view)) wrap.setAttribute("data-open", "")
  const opened: WordsField | null = openWordsField(editor, field, {
    text,
    label: "Margin note",
    placeholder: "A note in the margin",
    what: "A margin note",
    onLeave: (words, how, normal) => {
      const at = block()
      // Every way out but the caret taken elsewhere puts it back in the note's own line.
      if (at != null) leave(view, at, words, how !== "away", normal)
    },
    onKeep: (words, gone) => {
      const at = block()
      if (at != null) keep(view, at, words, gone ? null : opened)
    },
  })
  if (!opened) return wrap
  fields.set(wrap, { field: opened, view })
  writing.set(view, { field: opened, which: block })
  // Its mark, pressed again, puts it away.
  mark.addEventListener("mousedown", (event) => {
    const at = block()
    if (event.button !== 0 || at == null) return
    event.preventDefault()
    leave(view, at, opened.text(), true, false)
  })
  return wrap
}

/** A block drawn out over the margin (the page's title, page-looks.css): no note stands beside it, it would sit on it. */
function overMargin(view: EditorView, pos: number): boolean {
  const dom = view.nodeDOM(pos) as HTMLElement | null
  return !!dom?.getBoundingClientRect && dom.getBoundingClientRect().left < view.dom.getBoundingClientRect().left + parseFloat(getComputedStyle(view.dom).paddingLeft) - 1
}

/**
 * Whether another line's note already stands in the margin beside this line: a long note runs on down past its own
 * line, and the cue drawn there wrote “Click to write a note” over its words (the owner, 16 Dec, the commonplace book
 * page: Seneca's note under the cue).
 */
function covered(view: EditorView, pos: number, row?: number): boolean {
  const dom = view.nodeDOM(pos) as HTMLElement | null
  if (!dom?.getBoundingClientRect) return false
  // The row asked about, else the block's first.
  const top = row ?? dom.getBoundingClientRect().top
  const line = parseFloat(getComputedStyle(dom).lineHeight) || (parseFloat(getComputedStyle(view.dom).fontSize) || 16) * 1.5
  for (const note of view.dom.querySelectorAll<HTMLElement>("[data-margin-note]")) {
    // Its own note is no cover (a click there goes into it). A note inside it that is not its own is: a list's note
    // stands in its first item, and the cue for that item wrote over it (the owner, 17 Dec, Plato's note beside a list).
    if (dom.contains(note) && !note.dataset.id && view.state.doc.nodeAt(pos)?.attrs.margin) continue
    const box = note.getBoundingClientRect()
    if (box.height && box.bottom > top + 2 && box.top < top + line - 2) return true
  }
  return false
}

/**
 * Where a note can be written beside the words, in the window's x: the “Margin” look's column (past the + and the
 * grip, short of the words), or the room beside a wide page's column (page-looks.css, `--mf-note-room`), outside the
 * words' box and so clear of the grip and the line numbers. Null where neither is drawn (a narrow page: marks only).
 */
function column(view: EditorView): { left: number; right: number; width: number; free: boolean } | null {
  const style = getComputedStyle(view.dom)
  const box = view.dom.getBoundingClientRect()
  const em = parseFloat(style.fontSize) || 16
  const words = box.left + parseFloat(style.paddingLeft)
  if (view.dom.closest("[data-look-margin]") && style.getPropertyValue("--mf-margin-col").trim()) {
    const left = box.left + (parseFloat(style.getPropertyValue("--mf-margin-start")) || 0.5) * em
    const width = (parseFloat(style.getPropertyValue("--mf-margin-col")) || 8) * em - 0.75 * em
    // To the column's own edge, never on to the words: between them stand a heading's fold and the grip, and a pointer
    // resting there, just before a line's first letter, crossed in and out and the cue blinked on and off (the owner,
    // 17 Dec: "it even happens if my cursor is right behind the 'T'").
    return { left, right: Math.min(words, left + width), width, free: false }
  }
  const room = parseFloat(style.getPropertyValue("--mf-note-room"))
  if (!room) return null
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  // Past the grip where line numbers put it further out than the page's own room, as the notes are (page-looks.css,
  // `--mf-lines-grip`): the hint stood 22px into the words' side of the notes it offered.
  const past = Math.max(0, (parseFloat(style.getPropertyValue("--mf-lines-grip")) || 0) - 0.25 * rem - (4.75 * rem + (parseFloat(style.getPropertyValue("--mf-lines-extra")) || 0)))
  const edge = box.left - past
  return { left: edge - (0.75 + room) * rem, right: edge, width: (room - 0.6) * rem, free: true }
}

/**
 * The pointer still in the margin, level with the page's lines (top to bottom of the words): in its column, or on in
 * the bare strip between it and the words, the page's own edge, where the grip stands. The cue keeps to the line level
 * with the pointer there, and goes only once the pointer is over the words or out of the margin: it went at the room's
 * edge, a pixel into the page beside the very line it stood by, and came back beside the next (editor walk, 19 Dec:
 * x 653 with the page's edge at 652). A click there is the page's own, never the margin's (`inMargin`).
 */
function stillInMargin(view: EditorView, event: MouseEvent): boolean {
  const at = column(view)
  const box = view.dom.getBoundingClientRect()
  const words = box.left + parseFloat(getComputedStyle(view.dom).paddingLeft)
  return !!at && event.clientX >= at.left && event.clientX < Math.max(at.right, words) && event.clientY >= box.top && event.clientY <= box.bottom
}

/** The block beside the pointer when it is in that column; else null. */
function inMargin(view: EditorView, event: MouseEvent): { pos: number; text: string | null } | null {
  if (!writable(view) || (event.target !== view.dom && event.target !== view.dom.parentElement)) return null
  const at = column(view)
  if (!at || event.clientX < at.left || event.clientX >= at.right) return null
  const target = lineAt(view, event.clientY)
  // Beside the row the pointer is on: a note tied to a word on the block's first row covers that row, not the rest.
  const style = getComputedStyle(view.dom)
  const found = view.posAtCoords({ left: view.dom.getBoundingClientRect().left + parseFloat(style.paddingLeft) + 2, top: event.clientY })
  const row = found ? view.coordsAtPos(found.pos).top : undefined
  return target && !overMargin(view, target.pos) && !covered(view, target.pos, row) ? target : null
}

/** The block whose line is level with this height, whether or not it can take a note; null in a gap between blocks. */
function levelWith(view: EditorView, y: number): number | null {
  const target = lineAt(view, y)
  const dom = target ? (view.nodeDOM(target.pos) as HTMLElement | null) : null
  const box = dom?.getBoundingClientRect?.()
  return target && box && y >= box.top && y <= box.bottom ? target.pos : null
}

/** The block (a list's item, not the list) level with this height, read at the words' near edge. */
function lineAt(view: EditorView, y: number): { pos: number; text: string | null } | null {
  const style = getComputedStyle(view.dom)
  const words = view.dom.getBoundingClientRect().left + parseFloat(style.paddingLeft)
  const found = view.posAtCoords({ left: words + 2, top: y })
  let target = found ? marginTarget(view.state, found.pos) : null
  const list = target ? view.state.doc.nodeAt(target.pos) : null
  // Between two items, or on a bullet, the list itself is found: the item level with the pointer is read at the
  // words' far edge, which every item's line reaches.
  if (target && list && LISTS.includes(list.type.name)) {
    const far = view.posAtCoords({ left: view.dom.getBoundingClientRect().right - parseFloat(style.paddingRight) - 2, top: y })
    const item = far ? marginTarget(view.state, far.pos) : null
    if (item && item.pos > target.pos && item.pos < target.pos + list.nodeSize) target = item
  }
  return target
}

/** A click in the margin: a note on the first word of the row beside it, in the block found there. */
function clickIn(view: EditorView, event: MouseEvent, pos: number): void {
  const node = view.state.doc.nodeAt(pos)
  if (node?.attrs.margin) return enter(view, pos)
  const words = view.dom.getBoundingClientRect().left + parseFloat(getComputedStyle(view.dom).paddingLeft)
  const found = view.posAtCoords({ left: words + 2, top: event.clientY })
  if (!node) return
  const at = found && found.pos > pos && found.pos < pos + node.nodeSize ? rowStart(view, found.pos) : firstLine(node, pos).pos + 1
  tieAt(view, pos, at)
}

/**
 * The empty margin says what it is for, in the margin's own hand: beside the line the pointer is over, and, with the
 * “Margin” look on and nothing in it yet, beside the first line. Turned on with nothing in it, the margin was a blank
 * strip and a fine rule, and read as a switch that did nothing (the owner, 14 Dec: "to a normal person, it will look
 * like turning on margin does not work"). Beside a wide page with no look on, it is how a person meets the feature:
 * the pointer on its way to a line's grip passes through the room, and the room says it can be written in (the
 * owner, 16 Dec: "did not know the margin feature"); it never rests there unasked. It takes no clicks: a click there
 * is the margin's own, and writes beside that line.
 */
function marginCue(view: EditorView): { place: () => void; destroy: () => void } {
  const cue = document.createElement("div")
  cue.className = "mf-margin-cue"
  cue.setAttribute("aria-hidden", "true")
  cue.textContent = "Add a note in the margin"
  cue.hidden = true
  let hovered: number | null = null
  // The line it last stood beside for the pointer. In the look's empty column it rests there once the pointer has gone
  // on, not back beside the first line: the pointer drifting off the column and on again sent it up the page and down
  // again (the owner, 16 Dec: "why is it snapping in and out as i move my cursor down or up").
  let last: number | null = null
  // The place in the words level with the pointer: the cue stands beside that line of the block, not the block's
  // first line. Beside a three-line quote it stood at the quote's top, 40 to 60px over the pointer, then hopped to the
  // next block's top, so it ran away from the pointer (the owner, 18 Dec, rec.mov).
  let under: number | null = null
  let bound: HTMLElement | null = null
  /** A line a note can still be asked for beside. */
  const takes = (pos: number): boolean => {
    if (pos < 0 || pos >= view.state.doc.content.size) return false
    const node = view.state.doc.nodeAt(pos)
    return !!node && NOTED.has(node.type.name) && !node.attrs.margin && !!node.textContent.trim() && !overMargin(view, pos) && !covered(view, pos)
  }
  const place = (): void => {
    const host = view.dom.parentElement
    if (!host) return
    if (bound !== host) bind(host)
    const col = writable(view) ? column(view) : null
    const state = key.getState(view.state)
    // The page can change under a pointer at rest (another page opened, lines deleted): a line it no longer has is
    // forgotten, never asked of the page, which throws for a place past its end.
    if (hovered != null && hovered >= view.state.doc.content.size) hovered = null
    let at = hovered
    // Resting where the pointer last was, else beside the first line: only in the look's column while it is empty.
    if (at == null && col && !col.free && !state?.count) {
      if (last != null && takes(last)) at = last
      else view.state.doc.forEach((node, pos) => void (at == null && MARGINABLE.includes(node.type.name) && node.textContent.trim() && !overMargin(view, pos) && (at = pos)))
    }
    const node = at == null ? null : view.state.doc.nodeAt(at)
    const dom = at == null ? null : (view.nodeDOM(at) as HTMLElement | null)
    if (!col || state?.editing != null || !node || node.attrs.margin || !dom?.getBoundingClientRect) {
      cue.hidden = true
      return
    }
    // On the page from the first time it has somewhere to stand: an editor with no margin (a title, a thought's box)
    // never carries one. Once there it stays, faded while it has nothing to say, so it can fade back in and glide.
    if (cue.parentElement !== host) host.append(cue)
    const em = parseFloat(getComputedStyle(view.dom).fontSize) || 16
    // Measured from where the box it is placed in starts its words: that box is the page's scroller, so its top on
    // screen is not where its words begin once it has scrolled. Measured from its top on screen, the cue stood 1,242px
    // above the pointer's line on a page scrolled 1,242px, and on a note's words it took itself to be clear of
    // (pic-bar's pointer walk, 18 Dec).
    const box = (cue.offsetParent as HTMLElement | null) ?? host
    const seen = box.getBoundingClientRect()
    const hostBox = { left: seen.left + box.clientLeft - box.scrollLeft, top: seen.top + box.clientTop - box.scrollTop }
    cue.style.left = `${col.left - hostBox.left}px`
    cue.style.width = `${col.width}px`
    cue.style.textAlign = col.free ? "right" : ""
    // Its level is a glide (page-looks.css): from line to line it moves with the pointer, never jumps. Shown afresh it
    // fades in where it stands, set there first with no glide from wherever it last was.
    const inside = at != null && at === hovered && under != null && under > at && under < at + node.nodeSize
    // The top of the pointer's line, as a note's is measured (page-looks.css: 0.2rem under its line's top), not the top
    // of its letters, which sit lower by half the line's spare height: from the letters the cue stood 8px under the line
    // a note would stand level with (editor walk, 18 Dec).
    const looks = getComputedStyle(dom)
    const spare = Math.max(0, (parseFloat(looks.lineHeight) - parseFloat(looks.fontSize)) / 2) || 0
    const top = inside ? view.coordsAtPos(under!).top - spare : dom.getBoundingClientRect().top
    if (at != null && covered(view, at, top + spare)) {
      cue.hidden = true
      return
    }
    // Never over a note's words already in the margin: a long note runs on down beside the lines under its own, and a
    // note in the look's column is wider than its line (pic-bar's pointer walk, 18 Dec: the cue drawn on "Margin words").
    const from = top + 0.2 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
    const to = from + (cue.offsetHeight || 1.4 * em)
    const onNote = [...view.dom.querySelectorAll<HTMLElement>(".mf-margin-note .mf-margin-text")].some((one) => {
      const r = one.getBoundingClientRect()
      return r.height > 0 && r.top < to && r.bottom > from && r.left < col.left + col.width && r.right > col.left
    })
    if (onNote) {
      cue.hidden = true
      return
    }
    const level = `0 ${Math.round(from - hostBox.top)}px`
    if (cue.hidden) {
      cue.style.transition = "none"
      cue.style.translate = level
      void cue.offsetHeight
      cue.style.transition = ""
    } else cue.style.translate = level
    cue.hidden = false
  }
  // Where the pointer last stood: a page scrolled under a pointer at rest moves the lines past it with no move of the
  // pointer, and the cue stood on at the old line, 1,200px from the one now under it (pic-bar's pointer walk, 18 Dec).
  let pointer: { x: number; y: number } | null = null
  const scrolled = (): void => {
    if (!pointer || hovered == null) return
    const at = document.elementFromPoint(pointer.x, pointer.y)
    move({ clientX: pointer.x, clientY: pointer.y, target: at, button: 0 } as unknown as MouseEvent)
    // Placed again even beside the same line: move() passes a line it already stands by, read after the scroll.
    place()
  }
  const move = (event: MouseEvent): void => {
    pointer = { x: event.clientX, y: event.clientY }
    const found = inMargin(view, event)
    // Still in the margin, between two lines or beside a block that takes no note (a table, a formula): it stays by the
    // last line, and goes only when the pointer leaves the margin. It went out in every gap and came back at the next
    // line, so the pointer moving down the margin made it blink (the owner, 17 Dec: "the heck is happening here?").
    // Only in a gap: level with another line that takes no note (a heading, a line beside another's note), it goes,
    // and never stands by the line above or below offering that one (break-pointer, 18 Dec: the cue and grip stood
    // 14px above "Bullet words" and 26px below "Heading words", beside the noted line between them).
    let to = found ? found.pos : null
    if (!found && hovered != null && stillInMargin(view, event)) {
      const level = levelWith(view, event.clientY)
      if (level == null || level === hovered) return
      // Level with a line that does take a note, it goes on to that line, gliding, whatever the pointer is over in the
      // room there (`inMargin` reads only moves over the room itself): hidden for that one move, it came back beside the next line
      // with no glide, so it blinked out and jumped between two plain lines (editor walk, 19 Dec: 280, hidden, 309).
      if (takes(level)) to = level
    }
    const style = getComputedStyle(view.dom)
    const words = view.dom.getBoundingClientRect().left + parseFloat(style.paddingLeft)
    const line = to == null ? null : (view.posAtCoords({ left: words + 2, top: event.clientY })?.pos ?? null)
    const lineTop = line == null ? null : Math.round(view.coordsAtPos(line).top)
    if (to === hovered && (line == null || lineTop === (under == null ? null : Math.round(view.coordsAtPos(under).top)))) return
    hovered = to
    under = line
    if (to != null) last = to
    place()
  }
  const leave = (): void => void (hovered !== null && ((hovered = null), place()))
  // Beside a wide page the room is the editor's box's, not the words': its click writes there too.
  const press = (event: MouseEvent): void => {
    if (event.button !== 0 || event.target !== bound) return
    const found = inMargin(view, event)
    if (!found) return
    event.preventDefault()
    clickIn(view, event, found.pos)
  }
  // The box around the words: the editor joins it after it is made, so it is taken when the cue is first placed.
  const bind = (host: HTMLElement): void => {
    unbind()
    bound = host
    host.addEventListener("mousemove", move)
    host.addEventListener("mouseleave", leave)
    host.addEventListener("mousedown", press)
    window.addEventListener("scroll", scrolled, { capture: true, passive: true })
  }
  const unbind = (): void => {
    bound?.removeEventListener("mousemove", move)
    bound?.removeEventListener("mouseleave", leave)
    bound?.removeEventListener("mousedown", press)
    window.removeEventListener("scroll", scrolled, true)
    bound = null
  }
  return { place, destroy: () => (unbind(), cue.remove()) }
}

/**
 * Every margin note, and the one being written, as a widget inside its block. A widget is known by its words, not its
 * place, and the one being written by that alone: so it is never made again under the writer, whatever is typed in it
 * or changes in the lines above it (made anew, its small editor went, and the caret with it).
 */
function decorate(editor: Editor, state: EditorState, editing: Target | null, pending: Pending | null): { set: DecorationSet; count: number } {
  const found: Decoration[] = []
  let count = 0
  // Every block that holds a note, wherever it is: a list's item, and a noted line since turned into a list, a quote
  // or a callout, which keeps its note inside its new wrapping (only top-level blocks were looked at, so such a note
  // was kept but no longer drawn). Words are not gone into.
  state.doc.descendants((node, pos) => {
    // A block carried beside another keeps its note, hidden, until it stands on its own line again (the owner, 17 Dec:
    // "its margin note remains associated with it but hidden until its a standalone line again").
    if (SIDE_BY_SIDE.has(node.type.name)) return false
    if (node.isTextblock && !NOTED.has(node.type.name)) return false
    const text = String(node.attrs.margin ?? "")
    const write = pos === editing
    if (!NOTED.has(node.type.name) || !(text || write)) return !node.isTextblock
    const line = firstLine(node, pos)
    count += 1
    found.push(
      // The block the note is laid from: its note stands level with its top, whether or not it has words yet. The
      // block, not the line inside it: a quote's own marks are placed from the quote (its opening mark, page-looks.css).
      // It says nothing of the note's words: kept while it is still being written (`keep`), the note's block is drawn
      // again, and with this unchanged its widget, and the small editor in it, is carried over, not made again.
      Decoration.node(pos, pos + node.nodeSize, { "data-margin-host": "" }),
      // The line its widget is in is what it is measured from, whether or not the caret is there: the caret's own line
      // is positioned (its band), so a note on a list was measured from its first item while the caret was in it and
      // from the list otherwise, and stepped 17px sideways (the owner, 16 Dec: "why is that margin note shifting").
      Decoration.node(line.pos, line.pos + line.node.nodeSize, { "data-margin-line": "" }),
      Decoration.widget(line.pos + 1, (view, getPos) => noteView(editor, view, getPos, text, write, line.drop), {
        side: -1,
        key: write ? `margin:writing:${line.drop}` : `margin:${line.drop}:${text}`,
        stopEvent: () => true,
        ignoreSelection: true,
        destroy: (dom) => {
          const held = fields.get(dom as HTMLElement)
          if (!held) return
          held.field.destroy()
          if (writing.get(held.view)?.field === held.field) writing.delete(held.view)
        },
      }),
    )
    return !node.isTextblock
  })
  // Notes tied to words: each drawn from its words' line, level with the row its first word is on (`stack`), and the
  // one being written while it says nothing yet, from the words it was asked for beside.
  const tied = [...notesIn(state.doc).values()].map((runs) => runs[0])
  if (typeof editing === "string" && pending?.id === editing && !tied.some((one) => one.id === editing)) {
    const $at = state.doc.resolve(Math.min(pending.from, state.doc.content.size))
    if ($at.parent.isTextblock) tied.push({ id: editing, from: pending.from, to: pending.to, text: "", line: $at.start() })
  }
  const lines = new Set<number>()
  for (const one of tied) {
    const $line = state.doc.resolve(one.line)
    let beside = false
    for (let depth = $line.depth; depth >= 1; depth -= 1) beside ||= SIDE_BY_SIDE.has($line.node(depth).type.name)
    if (beside) continue
    const write = editing === one.id
    count += 1
    if (!lines.has(one.line)) {
      lines.add(one.line)
      found.push(Decoration.node(one.line - 1, one.line - 1 + $line.parent.nodeSize, { "data-margin-line": "" }))
    }
    found.push(
      Decoration.widget(one.line, (view, getPos) => noteView(editor, view, getPos, one.text, write, 0, one.id), {
        side: -1,
        key: write ? `margin:writing:${one.id}` : `margin:word:${one.id}:${one.text}`,
        stopEvent: () => true,
        ignoreSelection: true,
        destroy: (dom) => {
          const held = fields.get(dom as HTMLElement)
          if (!held) return
          held.field.destroy()
          if (writing.get(held.view)?.field === held.field) writing.delete(held.view)
        },
      }),
    )
  }
  return { set: DecorationSet.create(state.doc, found), count }
}

/**
 * A note is never lost or doubled by ordinary editing, and stays with its words.
 * - A change that takes a noted block away but keeps its words (two lines joined with ⌫ or Delete, or by deleting
 *   across them; an item lifted out of its list; a quote turned back into lines) hands the note to the block its words
 *   are in now, under any note that block has. Joining two noted lines kept the first line's note and dropped the
 *   second's without a word.
 * - A noted block split in two (↵ inside a noted line; a noted list cut in two by an item lifted out of its middle)
 *   leaves both halves wearing the note, as a split copies what the block holds: it stays with the half that holds
 *   the block's first words. ↵ at the very start of a noted line so takes the note down with the words, not left
 *   beside the empty line above. (`keepOnSplit` below only reaches ↵ at a line's end.)
 * A block deleted whole takes its note with it, as it should; a block moved or copied whole carries its own; Undo and
 * Redo put back exactly what was there.
 */
function rescued(trs: readonly Transaction[], before: EditorState, after: EditorState): Transaction | null {
  const held = key.getState(before)
  if (!held?.count || !trs.some((tr) => tr.docChanged) || restoring(trs) || attributesOnly(trs) || trs.every((tr) => !tr.docChanged || onlyWordsChanged(tr))) return null
  const size = after.doc.content.size
  /** The block of the note's own kind holding this place now (an item's note goes to an item), else the line there. */
  const blockAt = (pos: number, type: PMNode["type"]): number | null => {
    const $in = after.doc.resolve(Math.min(Math.max(pos, 0), size))
    let to: number | null = $in.depth === 0 && $in.nodeAfter && NOTED.has($in.nodeAfter.type.name) ? $in.pos : null
    for (let depth = $in.depth; depth > 0; depth -= 1) {
      const node = $in.node(depth)
      if (!NOTED.has(node.type.name)) continue
      if (node.type === type) return $in.before(depth)
      if (to === null) to = $in.before(depth)
    }
    return to
  }
  // Every noted block as it was before the change.
  const noted: { was: PMNode; from: number; text: string }[] = []
  before.doc.descendants((node, pos) => {
    if (NOTED.has(node.type.name) && node.attrs.margin) noted.push({ was: node, from: pos, text: node.attrs.margin as string })
    return !node.isTextblock
  })
  /** Notes handed to a block, and blocks whose note goes (gone down with its words, or a split's copy). */
  const give = new Map<number, string[]>()
  const take = new Set<number>()
  for (const { was, from, text } of noted) {
    // Where the block, the start of its words and its end are after every change, and whether each was deleted.
    let at = from
    let first = firstLine(was, from).pos + 1
    let last = from + was.nodeSize - 1
    let firstGone = false
    let lastGone = false
    for (const tr of trs) {
      at = tr.mapping.map(at, 1)
      const one = tr.mapping.mapResult(first, 1)
      const two = tr.mapping.mapResult(last, -1)
      firstGone ||= one.deleted
      lastGone ||= two.deleted
      first = one.pos
      last = two.pos
    }
    // Gone, words and all; unless the same words stand again in a block of its kind, written out afresh by a change
    // that replaced the stretch round them whole, which reads as gone to the mapping: the note goes with its words.
    // Only words that stood once and stand once, never a line said twice.
    if (firstGone && lastGone) {
      const again = (doc: PMNode): number[] => {
        const found: number[] = []
        doc.descendants((node, pos) => (node.type === was.type && node.textContent === was.textContent && found.push(pos), !node.isTextblock))
        return found
      }
      const now = was.textContent.trim() ? again(after.doc) : []
      if (now.length === 1 && again(before.doc).length === 1 && !after.doc.nodeAt(now[0])?.attrs.margin) (give.get(now[0]) ?? give.set(now[0], []).get(now[0])!).push(text)
      continue
    }
    const now = at <= size ? after.doc.nodeAt(at) : null
    const still = !firstGone && !!now && NOTED.has(now.type.name) && now.attrs.margin === text
    const head = blockAt(firstGone ? last : first, was.type)
    if (still) {
      const tail = lastGone ? null : blockAt(last, was.type)
      if (tail !== null && tail !== head && tail !== at && after.doc.nodeAt(tail)?.attrs.margin === text) take.add(tail)
      if (head === null || head === at) continue
      take.add(at)
    }
    if (head !== null) (give.get(head) ?? give.set(head, []).get(head)!).push(text)
  }
  if (!give.size && !take.size) return null
  const tr = after.tr
  for (const to of new Set([...give.keys(), ...take])) {
    const node = after.doc.nodeAt(to)
    if (!node || !NOTED.has(node.type.name)) continue
    const has = take.has(to) ? "" : String(node.attrs.margin ?? "")
    // Never a note's words twice: a note already held (whole, or as part of a note joined before) is not added again.
    // Added again at each join, the same credit stood four and five times in one note (editor-stress crowd, 18 Dec).
    const value = [...new Set([has, ...(give.get(to) ?? []).filter((one) => !has.includes(one))])].filter(Boolean).join("\n") || null
    if (value !== ((node.attrs.margin as string | null) ?? null)) tr.setNodeAttribute(to, "margin", value)
  }
  return tr.docChanged ? tr : null
}

/**
 * A note is kept on the line it is written beside, never on the list round it. Kept on a list it was drawn by the
 * list's first item, whichever that was: the first item carried away by its grip took the note out of sight with it
 * while the note stayed the list's, and let go, the note stood beside whatever item was first now (the owner, 18 Dec:
 * Seneca's credit beside the wrong quote after a move, "what the fuck is happening here?"). So a note found on a list
 * goes on to its first item, joined under any note that item has: as a page is read in (`linesNoted`), and after any
 * change that brings one in (a paste, a page laid in whole). New notes are asked for beside the item (`marginTarget`).
 */
function onLines(doc: PMNode, tr: Transaction): void {
  doc.descendants((node, pos) => {
    if (node.isTextblock) return false
    const item = node.firstChild
    if (!LISTS.includes(node.type.name) || !node.attrs.margin || !item || !NOTED.has(item.type.name)) return true
    tr.setNodeAttribute(pos, "margin", null)
    const has = String(item.attrs.margin ?? "")
    tr.setNodeAttribute(pos + 1, "margin", has.includes(node.attrs.margin) ? has : [has, node.attrs.margin].filter(Boolean).join("\n"))
    return true
  })
}

/**
 * The same for a page as it is read in, before its editor is made (haligtree-editor.tsx): it opens with each note on its
 * line, and a credit saved again and again in one note by joins before 18 Dec kept once (`oneCredit`); then each such
 * note tied to the first word of its line (lib/margin-words.ts `tiedOnOpen`). Shown so, saved so once the note is next
 * changed.
 */
export function linesNoted(read: JSONContent): JSONContent {
  return tiedOnOpen(listsNoted(read))
}
function listsNoted(read: JSONContent): JSONContent {
  const content = read.content?.map(listsNoted)
  const said = typeof read.attrs?.margin === "string" ? oneCredit(read.attrs.margin) : null
  const doc = said !== null && said !== read.attrs!.margin ? { ...read, attrs: { ...read.attrs, margin: said } } : read
  const kept = content && content.some((one, at) => one !== read.content![at]) ? { ...doc, content } : doc
  if (!LISTS.includes(doc.type ?? "") || !doc.attrs?.margin || !content?.length) return kept
  const [first, ...rest] = content
  const has = String(first.attrs?.margin ?? "")
  const margin = has.includes(doc.attrs.margin) ? has : [has, doc.attrs.margin].filter(Boolean).join("\n")
  return { ...doc, attrs: { ...doc.attrs, margin: null }, content: [{ ...first, attrs: { ...first.attrs, margin } }, ...rest] }
}

/** The notes each editor placed last: one drawn afresh since (its line redrawn round it) is placed again at once. */
/** What the pointer is over in each editor, for `lit`. */
const under = new WeakMap<EditorView, Element | null>()

/**
 * Which line a note belongs to shows (the owner, 18 Dec: "can you tell which block the margin note belongs to here?",
 * a credit four lines long ran on down beside the next paragraph). The pointer on a block, its note included, or the
 * caret in it, sets its note in full ink; the tint of the block under a note in the pointer is page-looks.css's alone
 * (an attribute set on a block is a change ProseMirror reads the block again for; a note is a widget, it reads none).
 * Each note's block is the nearest one holding it, so a noted item in a noted list lights its own note alone.
 */
function lit(view: EditorView): void {
  const over = under.get(view)
  const host = (el: Element | null | undefined): Element | null => el?.closest("[data-margin-host]") ?? null
  const fromLine = host(over)
  const at = view.hasFocus() ? view.domAtPos(view.state.selection.from).node : null
  const fromCaret = host(at instanceof Element ? at : at?.parentElement)
  // A note tied to words: lit by the pointer on it or on its words, or the caret in them; and the pointer on the note
  // lights its words alone, not their block (the owner, 18 Dec: "tie margin notes to words").
  const noteOver = over?.closest<HTMLElement>("[data-margin-note][data-id]")?.dataset.id ?? null
  const wordsOver = over?.closest("[data-margin-words]")?.getAttribute("data-margin-id") ?? null
  const $at = view.state.selection.$from
  const caretOn = view.hasFocus() ? [...$at.marks(), ...($at.nodeAfter?.marks ?? [])].find((one) => one.type.name === WORD_MARK)?.attrs.id ?? null : null
  for (const note of notesOf(view)) {
    const id = note.dataset.id
    if (id) note.toggleAttribute("data-lit", id === noteOver || id === wordsOver || id === caretOn)
    else note.toggleAttribute("data-lit", !!host(note) && (host(note) === fromLine || host(note) === fromCaret))
  }
  glow(view, noteOver)
}

/**
 * The words of the note under the pointer, lit (page-looks.css fades them): a rule of the page's own for those words,
 * by their note's id, so ProseMirror's own drawing of them is never touched.
 */
const glows = new WeakMap<EditorView, HTMLStyleElement>()
function glow(view: EditorView, id: string | null): void {
  let sheet = glows.get(view)
  if (!sheet && !id) return
  if (!sheet) {
    sheet = view.dom.ownerDocument.createElement("style")
    view.dom.ownerDocument.head.append(sheet)
    glows.set(view, sheet)
  }
  const rule = id ? `.tiptap.ProseMirror [data-margin-words][data-margin-id="${CSS.escape(id)}"] { background-color: var(--accent); box-shadow: 0 0 0 0.12em var(--accent); }` : ""
  if (sheet.textContent !== rule) sheet.textContent = rule
}

/** The frame each editor's `lit` waits for after a change. */
const litSoon = new WeakMap<EditorView, number>()

const placed = new WeakMap<EditorView, HTMLElement[]>()

/** This editor's own notes: a note shown inside this one (an embed) places its own. */
const notesOf = (view: EditorView): HTMLElement[] => [...view.dom.querySelectorAll<HTMLElement>("[data-margin-note]")].filter((one) => one.closest(".ProseMirror") === view.dom)

/** Whether a note was drawn afresh, or one went, since the notes were last placed. */
function redrawn(view: EditorView): boolean {
  const was = placed.get(view) ?? []
  const now = notesOf(view)
  return now.length !== was.length || now.some((one, at) => one !== was[at])
}

type Watch = { observe: (el: Element) => void; unobserve: (el: Element) => void }

/**
 * Notes that would stand on each other (a short line with a long note, the next line with its own) are set one
 * under the other, in the order of the page, so each is still beside its own block or the first free place under it.
 * Where the one under would so be pushed past its own block's last line, beside lines not its own, the one over it is
 * folded instead to the lines it has room for (a fade at its foot; pressed, it opens whole to be written in), and each
 * stands beside its own line. Only the notes the margin shows are placed; the rest are marks.
 *
 * Each note's place glides (page-looks.css). A note drawn afresh is set at its place before it is painted, with no
 * glide: another plugin's marks redrawing its line made the note anew, unplaced, and it was not placed again until
 * the page itself changed, so as the pointer and the caret moved over the lines the notes stood on each other one
 * moment and apart the next (the owner, 18 Dec). `watch` keeps each note's own size watched, so a note that grows
 * (its hand's letters loaded, its words wrapped anew) places the rest again.
 */
function stack(view: EditorView, watch?: Watch): void {
  const count = key.getState(view.state)?.count ?? 0
  const notes = count ? notesOf(view) : []
  const was = placed.get(view) ?? []
  placed.set(view, notes)
  for (const one of was) if (!notes.includes(one)) watch?.unobserve(one)
  if (!notes.length) return
  const fresh = notes.map((one) => !was.includes(one))
  const texts = notes.map((one) => one.querySelector<HTMLElement>(".mf-margin-text"))
  // Read whole: a fold from before is let go of first.
  notes.forEach((one, at) => {
    one.removeAttribute("data-folded")
    one.style.width = ""
    if (texts[at]) texts[at]!.style.maxHeight = ""
  })
  // Every place read before anything is written, and read where the page lays it, never where a slide shows it: a
  // block carried by its grip and let go is still sliding home as the note changes, and read from the screen its
  // note was pushed by the slide and drawn over its own words (editor-stress, 17 Dec).
  const words = laidAt(view.dom).left + parseFloat(getComputedStyle(view.dom).paddingLeft)
  // A note is placed from its block, and a block inside a list or a quote starts further in than the page's words:
  // each note is drawn back by as much, so every note and mark stands in the one column.
  const ins = notes.map((one) => (one.offsetParent instanceof HTMLElement ? Math.round(laidAt(one.offsetParent).left - words) : 0))
  // A note in a block that is in the hand (out of sight at home, block-carry.tsx) keeps no room in the margin.
  const shown = notes.map((one, at) => !!texts[at]?.offsetParent && !one.hasAttribute("data-open") && !one.closest("[data-carried]"))
  // Never past the edge of the box the page is cut to (the note's pane, else the window): a note beside a quote stood
  // off the page, only its last letters showing at the pane's edge (the owner, 18 Dec: "why the misalignement?"). One
  // short of room is moved in by as much and its words wrap in what is left.
  let clip: HTMLElement | null = view.dom.parentElement
  while (clip && clip !== document.body && getComputedStyle(clip).overflowX === "visible") clip = clip.parentElement
  const edge = (clip && clip !== document.body ? laidAt(clip).left - clip.scrollLeft : 0) + 4
  const short = notes.map((one, at) => (shown[at] ? Math.max(0, Math.ceil(edge - (laidAt(one).left - ins[at]))) : 0))
  // Narrowed before the heights are read, so the stacking below counts the lines it wraps to.
  const wide = notes.map((one) => one.offsetWidth)
  notes.forEach((one, at) => void (short[at] && (one.style.width = `${Math.max(48, wide[at] - short[at])}px`)))
  // Mid-carry, where the carry is sending each block counts too (`slideOf`): a note goes with its block's slide, and
  // is set apart from the others where they are all going.
  // A note tied to words stands level with the row its first word is on, however the line wraps: drawn from its line's
  // first row, it is set down by the rows between (read on the page as it is, so a slide moves both alike).
  const tied = notes.some((one) => one.dataset.id) ? notesIn(view.state.doc) : null
  const pending = key.getState(view.state)?.pending
  const lift = notes.map((one) => {
    const id = one.dataset.id
    const from = id ? (tied?.get(id)?.[0]?.from ?? (pending?.id === id ? pending.from : null)) : null
    if (from == null) return 0
    try {
      const start = view.state.doc.resolve(from).start()
      return from <= start ? 0 : Math.max(0, Math.round(view.coordsAtPos(from, 1).top - view.coordsAtPos(start + 1, -1).top))
    } catch {
      return 0
    }
  })
  const rects = notes.map((one, at) => { const top = laidAt(one).top + slideOf(one, view.dom) + lift[at]; return { top, bottom: top + one.offsetHeight } })
  const written = texts.find((one, at) => one && shown[at])
  const line = (written && parseFloat(getComputedStyle(written).lineHeight)) || 20
  const push = notes.map(() => 0)
  const fold: (number | null)[] = notes.map(() => null)
  let free = -Infinity
  let over = -1
  // In the order they stand down the page: notes tied to words on one line are drawn in no order of their own.
  const order = notes.map((_, at) => at).sort((a, b) => rects[a].top - rects[b].top)
  order.forEach((at) => {
    if (!shown[at]) return
    let by = Math.max(0, free - rects[at].top)
    // Each note's first line stands level with its own line's first line: the note above folds to the whole lines it
    // has room for. Pushed down within its own block instead, Seneca's credit stood 43px under the top of its quote
    // with Leonardo's long credit carried above it (editor-stress crowd, 18 Dec), and read as the next line's. Pushed
    // only when the one above cannot fold: being written, or with not one line of room.
    if (by && over >= 0 && !notes[over].hasAttribute("data-writing")) {
      const room = Math.floor((rects[at].top - 4 - (rects[over].top + push[over])) / line) * line
      if (room >= line) (fold[over] = room), (by = 0)
    }
    push[at] = by
    free = rects[at].bottom + by + 4
    over = at
  })
  notes.forEach((one, at) => {
    if (fold[at] != null && texts[at]) (texts[at]!.style.maxHeight = `${fold[at]}px`), one.setAttribute("data-folded", "")
    if (fresh[at]) one.style.transition = "none"
    const x = short[at] - ins[at]
    const y = push[at] + lift[at]
    one.style.translate = x || y ? `${x}px ${y}px` : ""
  })
  if (!fresh.some(Boolean)) return
  // Set where they stand before they are painted, then gliding from there on.
  void view.dom.offsetHeight
  notes.forEach((one, at) => {
    if (!fresh[at]) return
    one.style.transition = ""
    watch?.observe(one)
  })
}

/**
 * A note tied to words (lib/margin-words.ts): the words it is about wear it, its own words in `margin`. Never grown by
 * typing at its edge, and any number of notes may lie on the same words. On the copied HTML, so a note pasted
 * elsewhere comes with its words.
 */
const MarginWords = Mark.create({
  name: WORD_MARK,
  inclusive: false,
  excludes: "",
  addAttributes() {
    return {
      id: { default: null, parseHTML: (element: HTMLElement) => element.getAttribute("data-margin-id") || newNoteId(), renderHTML: ({ id }: { id?: string | null }) => (id ? { "data-margin-id": id } : {}) },
      margin: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-margin-words") ?? "", renderHTML: ({ margin }: { margin?: string | null }) => ({ "data-margin-words": margin ?? "" }) },
    }
  },
  parseHTML() {
    return [{ tag: "span[data-margin-words]" }]
  },
  renderHTML({ HTMLAttributes }) {
    return ["span", HTMLAttributes, 0]
  },
})

/** The caret on the first row of a line with a note: where the browser's own caret moves step past the note. */
function notedFirstRow(view: EditorView): boolean {
  const { $head } = view.state.selection
  if (!$head.parent.isTextblock) return false
  let tied = false
  $head.parent.forEach((one) => void (one.marks.some((mark) => mark.type.name === WORD_MARK) && (tied = true)))
  const noted = tied || !!$head.parent.attrs.margin || ($head.depth > 1 && !!$head.node(-1).attrs.margin)
  return noted && view.endOfTextblock("up")
}

/** The place level with `top` at `left`, when it is inside [from, to]; else `or`. */
function placeAt(view: EditorView, left: number, top: number, from: number, to: number, or: number): number {
  const found = view.posAtCoords({ left, top })
  return found && found.pos >= from && found.pos <= to ? found.pos : or
}

/**
 * The column ↑ and ↓ keep: the caret's left as a run of them began, and where the last of them put the caret. Any
 * other key, a click or typing moves the caret elsewhere, and the run is over.
 */
const goals = new WeakMap<EditorView, { x: number; at: number | null; from: number; ours: boolean }>()

/**
 * ↑ or ↓ from the first row of a noted line, at the run's column. There the browser's own move stepped past the note
 * at the start of the words: ↑ went two lines up, past the line above (editor walk, 19 Dec). Everywhere else the move
 * is the browser's own (a folded heading, a callout, a table, code each step as they always do), and the run's column
 * is kept through its moves. One more: once the page has moved the caret, the browser takes its column afresh from
 * where the caret stands, so while that is off the run's column (a short line the column did not reach: a callout's
 * first words stand further in) the page makes the next move too, and hands the run back once the caret is on its
 * column again. The browser's own then carries on from the same place it would have with no note on the page.
 */
function upDown(view: EditorView, up: boolean, shift: boolean): boolean {
  const { state } = view
  const { $head, head } = state.selection
  const was = goals.get(view)
  const row = view.coordsAtPos(head, head === $head.start() ? 1 : -1)
  const live = !!was && was.at === head
  const x = live ? was.x : row.left
  // Half a letter: a caret set by the page stands on the letter edge nearest the column.
  const off = live && was.ours && Math.abs(row.left - x) > 6
  if (!$head.parent.isTextblock || (!notedFirstRow(view) && !off)) {
    goals.set(view, { x, at: null, from: head, ours: false })
    return false
  }
  let to: number
  if (!view.endOfTextblock(up ? "up" : "down")) {
    // A row of the same line.
    const y = up ? row.top - (row.bottom - row.top) / 2 : row.bottom + (row.bottom - row.top) / 2
    to = placeAt(view, x, y, $head.start(), $head.end(), up ? $head.start() : $head.end())
  } else {
    // The nearest row drawn above or below this one, at the column: a folded section's lines are not drawn, and a
    // table's next cell along the same row is not above or below it; in a table, the cell under the column.
    const near = (from: Selection): boolean => {
      const dom = view.nodeDOM(from.$head.before()) as HTMLElement | null
      if (!dom?.getClientRects?.().length) return false
      const edge = view.coordsAtPos(up ? from.$head.end() : from.$head.start())
      return up ? edge.bottom <= row.top + 1 : edge.top >= row.bottom - 1
    }
    let next = Selection.findFrom(state.doc.resolve(up ? $head.before() : $head.after()), up ? -1 : 1, true)
    while (next && !near(next)) next = Selection.findFrom(state.doc.resolve(up ? next.$head.before() : next.$head.after()), up ? -1 : 1, true)
    if (!next) return false
    const edge = view.coordsAtPos(up ? next.$head.end() : next.$head.start())
    const found = view.posAtCoords({ left: x, top: (edge.top + edge.bottom) / 2 })
    const $found = found ? state.doc.resolve(found.pos) : null
    to = $found && $found.parent.isTextblock && $found.parent !== $head.parent ? $found.pos : up ? next.$head.end() : next.$head.start()
  }
  view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, shift ? state.selection.anchor : to, to)).scrollIntoView())
  goals.set(view, { x, at: to, from: head, ours: true })
  return true
}

export const MarginNotes = Extension.create({
  name: "marginNotes",

  addExtensions() {
    return [MarginWords]
  },

  addGlobalAttributes() {
    return [
      {
        types: [...NOTED],
        attributes: {
          // On the copied HTML as `data-margin`, so a block pasted into another note keeps its note.
          margin: {
            default: null,
            // A line split in two keeps its note on the first half only: Enter at a noted line's end made a new line
            // wearing a copy of the same note (16 Dec). This reaches ↵ at a line's end alone; ↵ inside a line copies
            // everything the line holds, and `rescued` takes the copy off.
            keepOnSplit: false,
            parseHTML: (element: HTMLElement) => element.getAttribute("data-margin") || null,
            renderHTML: ({ margin }: { margin?: string | null }) => (margin ? { "data-margin": margin } : {}),
          },
        },
      },
    ]
  },

  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      new Plugin<State>({
        key,
        state: {
          init: (_, state) => ({ editing: null, pending: null, visit: 0, ...decorate(editor, state, null, null) }),
          apply(tr, old, _, state) {
            const meta = tr.getMeta(key) as Meta | undefined
            if (meta === undefined && !tr.docChanged) return old
            // Words typed in a line: every note only moves with the text.
            if (meta === undefined && old.editing == null && onlyWordsChanged(tr)) return { ...old, set: old.set.map(tr.mapping, tr.doc) }
            const editing = meta !== undefined ? meta.to : typeof old.editing === "number" ? tr.mapping.map(old.editing) : old.editing
            const was = meta !== undefined ? (meta.pending ?? null) : old.pending
            const pending = !was || editing !== was.id ? null : meta !== undefined ? was : { ...was, from: tr.mapping.map(was.from, 1), to: tr.mapping.map(was.to, -1) }
            // A new visit only when another note is gone into: a note emptied while written in stays the same visit.
            const visit = old.visit + (meta?.to != null && meta.to !== old.editing ? 1 : 0)
            return { editing, pending, visit, ...decorate(editor, state, editing, pending) }
          },
        },
        appendTransaction: (trs, before, after) => {
          // Each only sets notes on blocks and words, moving no place, so all write into one change.
          const out = rescued(trs, before, after) ?? after.tr
          // Notes tied to words kept through what takes words or brings them in (lib/margin-words.ts); Undo and Redo
          // put back exactly what was there.
          if (!restoring(trs)) tiedKept(trs, before, after, out)
          // A note brought in on a list (a paste, a page laid in whole) goes on to its line. Words typed change no block.
          if (key.getState(after)?.count && !trs.every((one) => !one.docChanged || onlyWordsChanged(one))) onLines(out.doc, out)
          return out.docChanged ? out : null
        },
        props: {
          decorations: (state) => key.getState(state)?.set,
          // A click in the empty margin beside a block writes there, as a pencil would (the owner, 13 Dec: "it says the
          // 'margin' is for my own notes but ive never been able to type in it"; it opened only from the “⋮⋮” menu).
          // Any key but ↑ and ↓ ends a run of them (`upDown`).
          handleKeyDown: (view, event) => {
            if (!["ArrowUp", "ArrowDown", "Shift", "Meta", "Alt", "Control"].includes(event.key)) goals.delete(view)
            return false
          },
          handleDOMEvents: {
            mousedown: (view, event) => {
              goals.delete(view)
              if (event.button !== 0) return false
              const found = inMargin(view, event)
              if (!found) return false
              event.preventDefault()
              clickIn(view, event, found.pos)
              return true
            },
          },
        },
        view: (view) => {
          // The notes are placed when the page changed size, as well as when the notes did.
          const cue = marginCue(view)
          const size = new ResizeObserver(() => (stack(view, size), cue.place()))
          size.observe(view.dom)
          stack(view, size)
          // A carry sending blocks out of the way: the notes are set apart again where the blocks are going.
          const slid = (): void => void (!view.isDestroyed && stack(view, size))
          slidesHeard.add(slid)
          // The margin look is turned on and off on the page around the editor, which tells its editors (page-looks.tsx
          // PageLooksMark), as it tells the line numbers; no watch on the whole window for it.
          const looked = (): void => cue.place()
          view.dom.addEventListener(PAGE_LOOK, looked)
          // A frame on: the editor may not be on its page yet as it is made.
          const first = requestAnimationFrame(looked)
          // What the pointer is over: a note, or a line (`lit`).
          const over = (event: MouseEvent): void => (under.set(view, event.target as Element), lit(view))
          const out = (): void => (under.set(view, null), lit(view))
          const turned = (): void => lit(view)
          view.dom.addEventListener("mouseover", over)
          view.dom.addEventListener("mouseleave", out)
          view.dom.addEventListener("focusin", turned)
          view.dom.addEventListener("focusout", turned)
          return {
            update: (now, before) => {
              // The browser's own ↑ or ↓ in a run: the run's column kept for the next (`upDown`).
              // Its column is where the caret came down, as the browser's own is, unless the line was too short to reach
              // it (the caret at the line's end, short of it), where the browser keeps it for the next line.
              const goal = goals.get(now)
              const { head, $head } = now.state.selection
              if (goal && goal.at === null && head !== goal.from) {
                goal.at = head
                const left = now.coordsAtPos(head, head === $head.start() ? 1 : -1).left
                if (!(head === $head.end() && left < goal.x)) goal.x = left
              }
              // Lit after the change is done with, a frame on: run inside the update, it wrote to the notes while the
              // input rules were still at work, and "> " at a line's start stopped making a quote (18 Dec).
              cancelAnimationFrame(litSoon.get(now) ?? 0)
              litSoon.set(now, requestAnimationFrame(() => lit(now)))
              if (now.state.doc === before.doc && key.getState(now.state) === key.getState(before)) {
                // The page is the same, but a note may have been drawn afresh with its line (another plugin's marks
                // changed round it as the caret or the pointer moved): placed again before it is painted.
                if (key.getState(now.state)?.count && redrawn(now)) stack(now, size)
                return
              }
              stack(now, size)
              cue.place()
              // A note just gone into: written where it stands, as a caption is, the caret where its words were
              // pressed, else at their end. A frame later, as a caption's is: the menu that asked for it gives the
              // keys back to the editor as it closes.
              const state = key.getState(now.state)
              const held = writing.get(now)
              if (!held || state?.editing == null || state.visit === key.getState(before)?.visit) return
              const at = clicked
              clicked = null
              requestAnimationFrame(() => held.field.focus(at))
            },
            destroy: () => (cancelAnimationFrame(litSoon.get(view) ?? 0), glows.get(view)?.remove(), view.dom.removeEventListener("mouseover", over), view.dom.removeEventListener("mouseleave", out), view.dom.removeEventListener("focusin", turned), view.dom.removeEventListener("focusout", turned), slidesHeard.delete(slid), size.disconnect(), view.dom.removeEventListener(PAGE_LOOK, looked), cancelAnimationFrame(first), cue.destroy()),
          }
        },
      }),
    ]
  },

  // ⌥⌘M beside a picture's caption key: on a line of words it writes in the margin. In every editor that draws notes,
  // not only a note's page (quick capture, a sticky, the Day page): where there is no room beside the words, the note
  // opens as its card, as a kept one does there. It showed kept notes there and could start none.
  addKeyboardShortcuts() {
    return {
      "Mod-Alt-m": ({ editor }) => {
        const found = marginTarget(editor.state, editor.state.selection.from)
        if (!found || !takesMarginNotes(editor)) return false
        startMarginNote(editor, found.pos)
        return true
      },
      // From a noted line's first row: to its start or end, as on any line. The note stands at the very start of the
      // line's words, a piece that cannot be written in, and the browser's own moves stepped past it and out: ⌘← at the
      // start of a noted line put the caret on the line above (editor walk, 18 Dec), and End there left it where it
      // was, so ↵ meant for the line's end pushed the line and its note down (editor walk, 19 Dec). ↑ and ↓ are
      // `upDown`'s. Other rows, and lines with no note, are the browser's own.
      ...Object.fromEntries(["Mod-ArrowLeft", "Home", "Mod-ArrowRight", "End"].flatMap((key) => [key, `Shift-${key}`]).map((key) => [key, ({ editor }: { editor: Editor }) => {
        const { state, view } = editor
        const { $head } = state.selection
        if (!notedFirstRow(view)) return false
        let to = $head.start()
        if (key.endsWith("End") || key.endsWith("ArrowRight")) {
          to = $head.end()
          // Wrapped: the first row's end, read where the page draws it.
          const box = (view.nodeDOM($head.before()) as HTMLElement | null)?.getBoundingClientRect()
          if (box && !view.endOfTextblock("down")) {
            const row = view.coordsAtPos($head.pos)
            to = placeAt(view, box.right - 1, (row.top + row.bottom) / 2, $head.start(), $head.end(), to)
          }
        }
        const keep = key.startsWith("Shift") ? state.selection.anchor : to
        view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, keep, to)).scrollIntoView())
        return true
      }])),
      ...Object.fromEntries(["ArrowUp", "ArrowDown"].flatMap((key) => [key, `Shift-${key}`]).map((key) => [key, ({ editor }: { editor: Editor }) => upDown(editor.view, key.endsWith("Up"), key.startsWith("Shift"))])),
    }
  },
})
