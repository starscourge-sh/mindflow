import { Extension, type Editor } from "@tiptap/core"
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state"
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view"

import { onlyWordsChanged } from "@/lib/tiptap-utils"
import { PAGE_LOOK } from "./line-numbers"

/**
 * Notes of your own in the page's margin, as written beside a commonplace book's lines (item 109). A note is an
 * attribute of its block, so it goes where the block goes: dragged, copied, folded or pushed down by what is written
 * above it. Only top-level blocks that are one box of words carry one (a quote, a list, a heading, a line).
 * The margin is the one page-looks.css draws for “Margin” look; on a page too narrow for it, a note is a
 * small mark by its block, opened on a click.
 */
const MARGINABLE = ["paragraph", "heading", "blockquote", "bulletList", "orderedList", "taskList"]

type State = { editing: number | null; set: DecorationSet; count: number }
const key = new PluginKey<State>("marginNotes")

/** Write a margin note for the block at `pos`, or go back into the one it has. */
export function startMarginNote(editor: Editor, pos: number): void {
  editor.view.dispatch(editor.state.tr.setMeta(key, pos))
  // The page draws its margin only with the margin look on (page-looks.tsx turns it on for this note).
  window.dispatchEvent(new CustomEvent(MARGIN_ASKED, { detail: editor.view.dom }))
}

/** Said when a note in the margin is asked for: the note's page turns its margin look on (page-looks.tsx). */
export const MARGIN_ASKED = "haligtree:margin-asked"

/** The top-level block at or around `pos` that can carry a margin note, with its place. */
export function marginTarget(state: EditorState, pos: number): { pos: number; text: string | null } | null {
  const $pos = state.doc.resolve(Math.min(Math.max(pos, 0), state.doc.content.size))
  if ($pos.depth < 1) return null
  const at = $pos.before(1)
  const node = state.doc.nodeAt(at)
  return node && MARGINABLE.includes(node.type.name) ? { pos: at, text: (node.attrs.margin as string | null) ?? null } : null
}

/** Leave the note: its words are kept (an empty note goes), then the caret goes back to the block. */
function leave(view: EditorView, at: number, text: string, back: boolean): void {
  const node = view.state.doc.nodeAt(at)
  if (!node) return
  const value = text.replace(/[ \t]+\n/g, "\n").trim() || null
  const tr = view.state.tr.setMeta(key, null)
  if (value !== (node.attrs.margin ?? null)) tr.setNodeAttribute(at, "margin", value)
  if (back) tr.setSelection(TextSelection.near(tr.doc.resolve(at + node.nodeSize - 1), -1))
  view.dispatch(tr)
  if (back) view.focus()
}

/** The note in the margin: its own small text field, outside the document's text. */
function noteView(view: EditorView, getPos: () => number | undefined, text: string, fresh: boolean): HTMLElement {
  const wrap = document.createElement("aside")
  wrap.className = "mf-margin-note"
  wrap.setAttribute("data-margin-note", "")
  wrap.contentEditable = "false"
  if (fresh) wrap.setAttribute("data-fresh", "")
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
  field.spellcheck = true
  field.setAttribute("role", "textbox")
  field.setAttribute("aria-label", "Margin note")
  if (view.editable) field.contentEditable = "plaintext-only"
  wrap.append(mark, field)
  mark.addEventListener("click", () => {
    const open = !wrap.hasAttribute("data-open")
    wrap.toggleAttribute("data-open", open)
    if (open) field.focus()
  })
  let done = false
  const finish = (back: boolean): void => {
    if (done) return
    done = true
    wrap.removeAttribute("data-open")
    const at = getPos()
    // The block's own position: the widget stands one inside it.
    if (at != null) leave(view, at - 1, field.textContent ?? "", back)
  }
  field.addEventListener("keydown", (event) => {
    if (event.isComposing) return
    const meta = event.metaKey || event.ctrlKey
    const out = (event.key === "Enter" && !event.shiftKey) || event.key === "Escape"
    // The browser's own select all reaches for the whole note around it.
    if (!out && !(meta && event.key === "a")) return
    event.preventDefault()
    if (out) finish(true)
    else getSelection()?.selectAllChildren(field)
  })
  // The same note is kept when nothing about it changed, so each visit starts afresh.
  field.addEventListener("focus", () => (done = false))
  // Not when the whole window goes to the back: you come back to the same note.
  field.addEventListener("blur", () => document.hasFocus() && finish(false))
  return wrap
}

/**
 * The block beside the pointer when it is in the margin's column (past the + and the grip, short of the words), with
 * the margin drawn; else null.
 */
function inMargin(view: EditorView, event: MouseEvent): { pos: number; text: string | null } | null {
  if (event.target !== view.dom || !view.dom.closest("[data-look-margin]")) return null
  const style = getComputedStyle(view.dom)
  // Only while the column is drawn: on a page too narrow for it (page-looks.css) there is no margin to write in.
  if (!style.getPropertyValue("--mf-margin-col").trim()) return null
  const box = view.dom.getBoundingClientRect()
  const em = parseFloat(style.fontSize) || 16
  const start = box.left + (parseFloat(style.getPropertyValue("--mf-margin-start")) || 3.5) * em
  const words = box.left + parseFloat(style.paddingLeft)
  if (event.clientX < start || event.clientX >= words) return null
  const at = view.posAtCoords({ left: words + 2, top: event.clientY })
  return at ? marginTarget(view.state, at.pos) : null
}

/**
 * The empty margin says what it is for, in the margin's own hand: beside the first line while no note is written,
 * and beside the line the pointer is over. Turned on with nothing in it, the margin was a blank strip and a fine
 * rule, and read as a switch that did nothing (the owner, 14 Dec: "to a normal person, it will look like turning on
 * margin does not work"). It takes no clicks: a click there is the margin's own, and writes beside that line.
 */
function marginCue(view: EditorView): { place: () => void; destroy: () => void } {
  const cue = document.createElement("div")
  cue.className = "mf-margin-cue"
  cue.setAttribute("aria-hidden", "true")
  cue.textContent = "Click to write a note"
  cue.hidden = true
  let hovered: number | null = null
  const place = (): void => {
    const host = view.dom.parentElement
    if (!host) return
    if (cue.parentElement !== host) host.append(cue)
    const style = getComputedStyle(view.dom)
    const shown = !!view.dom.closest("[data-look-margin]") && view.editable && !!style.getPropertyValue("--mf-margin-col").trim()
    const state = key.getState(view.state)
    let at = hovered
    // Resting beside the first line only while the margin is empty, and no source stands at its top.
    if (at == null && !state?.count && !host.querySelector("[data-margin-source]")) {
      view.state.doc.forEach((node, pos) => void (at == null && MARGINABLE.includes(node.type.name) && node.textContent.trim() && (at = pos)))
    }
    const node = at == null ? null : view.state.doc.nodeAt(at)
    const dom = at == null ? null : (view.nodeDOM(at) as HTMLElement | null)
    if (!shown || state?.editing != null || !node || node.attrs.margin || !dom?.getBoundingClientRect) {
      cue.hidden = true
      return
    }
    const em = parseFloat(style.fontSize) || 16
    const hostBox = host.getBoundingClientRect()
    const box = view.dom.getBoundingClientRect()
    cue.style.left = `${box.left - hostBox.left + (parseFloat(style.getPropertyValue("--mf-margin-start")) || 3.5) * em}px`
    cue.style.top = `${dom.getBoundingClientRect().top - hostBox.top + 0.2 * em}px`
    cue.style.width = `${(parseFloat(style.getPropertyValue("--mf-margin-col")) || 8) * em - 0.75 * em}px`
    cue.hidden = false
  }
  const move = (event: MouseEvent): void => {
    const found = inMargin(view, event)
    const to = found ? found.pos : null
    if (to !== hovered) (hovered = to, place())
  }
  const leave = (): void => void (hovered !== null && ((hovered = null), place()))
  view.dom.addEventListener("mousemove", move)
  view.dom.addEventListener("mouseleave", leave)
  return {
    place,
    destroy: () => (view.dom.removeEventListener("mousemove", move), view.dom.removeEventListener("mouseleave", leave), cue.remove()),
  }
}

/** Every margin note, and the empty one being written, as a widget inside its block. */
function decorate(state: EditorState, editing: number | null): { set: DecorationSet; count: number } {
  const found: Decoration[] = []
  state.doc.forEach((node, pos) => {
    const text = String(node.attrs.margin ?? "")
    if (!MARGINABLE.includes(node.type.name) || !(text || pos === editing)) return
    found.push(
      Decoration.widget(pos + 1, (view, getPos) => noteView(view, getPos, text, pos === editing), {
        side: -1,
        key: `margin:${pos}:${text}:${pos === editing}`,
        stopEvent: () => true,
        ignoreSelection: true,
      }),
    )
  })
  return { set: DecorationSet.create(state.doc, found), count: found.length }
}

/**
 * Notes that would stand on each other (a short line with a long note, the next line with its own) are set one
 * under the other, in the order of the page, so each is still beside its own block or the first free place under it.
 * Only the notes the margin shows are placed; the rest are marks.
 */
function stack(view: EditorView): void {
  const count = key.getState(view.state)?.count ?? 0
  if (!count) return
  const notes = [...view.dom.querySelectorAll<HTMLElement>("[data-margin-note]")]
  for (const one of notes) one.style.translate = ""
  // Every place read before anything is written.
  const shown = notes.filter((one) => one.querySelector<HTMLElement>(".mf-margin-text")?.offsetParent && !one.hasAttribute("data-open"))
  const rects = shown.map((one) => one.getBoundingClientRect())
  let free = -Infinity
  shown.forEach((one, at) => {
    const push = Math.max(0, free - rects[at].top)
    if (push) one.style.translate = `0 ${push}px`
    free = rects[at].bottom + push + 4
  })
}

export const MarginNotes = Extension.create({
  name: "marginNotes",

  addGlobalAttributes() {
    return [
      {
        types: MARGINABLE,
        attributes: {
          // On the copied HTML as `data-margin`, so a block pasted into another note keeps its note.
          margin: {
            default: null,
            parseHTML: (element: HTMLElement) => element.getAttribute("data-margin") || null,
            renderHTML: ({ margin }: { margin?: string | null }) => (margin ? { "data-margin": margin } : {}),
          },
        },
      },
    ]
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<State>({
        key,
        state: {
          init: (_, state) => ({ editing: null, ...decorate(state, null) }),
          apply(tr, old, _, state) {
            const meta = tr.getMeta(key) as number | null | undefined
            if (meta === undefined && !tr.docChanged) return old
            // Words typed in a line: every note only moves with the text.
            if (meta === undefined && old.editing == null && onlyWordsChanged(tr)) return { editing: null, set: old.set.map(tr.mapping, tr.doc), count: old.count }
            const editing = meta !== undefined ? meta : old.editing == null ? null : tr.mapping.map(old.editing)
            return { editing, ...decorate(state, editing) }
          },
        },
        props: {
          decorations: (state) => key.getState(state)?.set,
          // A click in the empty margin beside a block writes there, as a pencil would (the owner, 13 Dec: "it says the
          // 'margin' is for my own notes but ive never been able to type in it"; it opened only from the “⋮⋮” menu).
          handleDOMEvents: {
            mousedown: (view, event) => {
              if (event.button !== 0) return false
              const found = inMargin(view, event)
              if (!found) return false
              event.preventDefault()
              view.dispatch(view.state.tr.setMeta(key, found.pos))
              return true
            },
          },
        },
        view: (view) => {
          // The notes are placed when the page changed size, as well as when the notes did.
          const cue = marginCue(view)
          const size = new ResizeObserver(() => (stack(view), cue.place()))
          size.observe(view.dom)
          stack(view)
          // The margin look is turned on and off on the page around the editor, which tells its editors (page-looks.tsx
          // PageLooksMark), as it tells the line numbers; no watch on the whole window for it.
          const looked = (): void => cue.place()
          view.dom.addEventListener(PAGE_LOOK, looked)
          // A frame on: the editor may not be on its page yet as it is made.
          const first = requestAnimationFrame(looked)
          return {
            update: (now, before) => {
              if (now.state.doc === before.doc && key.getState(now.state) === key.getState(before)) return
              stack(now)
              cue.place()
              // A new note: written where it stands, as a caption is.
              const fresh = now.dom.querySelector<HTMLElement>("[data-margin-note][data-fresh]")
              // On a page too narrow for the margin the note opens as its card, so there is a field to write in.
              if (fresh && !fresh.querySelector<HTMLElement>(".mf-margin-text")?.offsetParent) fresh.setAttribute("data-open", "")
              // A frame later, as a caption's is: the menu that asked for it gives the keys back to the editor as it closes.
              const field = fresh?.querySelector<HTMLElement>(".mf-margin-text")
              if (field) requestAnimationFrame(() => (field.focus(), getSelection()?.selectAllChildren(field), getSelection()?.collapseToEnd()))
            },
            destroy: () => (size.disconnect(), view.dom.removeEventListener(PAGE_LOOK, looked), cancelAnimationFrame(first), cue.destroy()),
          }
        },
      }),
    ]
  },

  // ⌥⌘M beside a picture's caption key: on a line of words it writes in the margin.
  addKeyboardShortcuts() {
    return {
      "Mod-Alt-m": ({ editor }) => {
        const found = marginTarget(editor.state, editor.state.selection.from)
        if (!found || !editor.view.dom.closest(".note-pane")) return false
        startMarginNote(editor, found.pos)
        return true
      },
    }
  },
})
