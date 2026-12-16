import { Extension, type Editor, type JSONContent } from "@tiptap/core"
import { NodeSelection, Plugin, PluginKey, Selection, TextSelection, type EditorState } from "@tiptap/pm/state"
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view"

import { onlyWordsChanged } from "@/lib/tiptap-utils"
import { isAudio } from "@/lib/transcribe"
import { under } from "./block-room"
import { vimPluginKey } from "./vim-mode"
import { openWordsField, type WordsField } from "./words-field"

/** What can carry a caption: a picture, a YouTube video, a stored video or recording, a graph or a drawing. */
const MEDIA = new Set(["image", "youtube", "attachment", "graph", "excalidraw"])

type State = { editing: number | null; set: DecorationSet }
const key = new PluginKey<State>("caption")

/** A paragraph that is only words in italics: how a caption is written in Markdown. */
const captionLine = (node?: JSONContent): string | null =>
  node?.type === "paragraph" && node.content?.length && node.content.every((part) => part.type === "text" && part.marks?.length === 1 && part.marks[0].type === "italic")
    ? node.content.map((part) => part.text).join("").trim() || null
    : null

/**
 * An italic line straight under a picture or a video becomes its caption, the
 * way Obsidian notes write one. One level: the reader recurses on its own.
 */
export function absorbCaptions(content: JSONContent[]): JSONContent[] {
  const out: JSONContent[] = []
  for (const node of content) {
    const before = out[out.length - 1]
    const text = before && MEDIA.has(before.type ?? "") && !before.attrs?.caption ? captionLine(node) : null
    if (text) out[out.length - 1] = { ...before, attrs: { ...before.attrs, caption: text } }
    else out.push(node)
  }
  return out.length === content.length ? content : out
}

/** The same, all the way down: for a note saved before captions were real. */
const absorbAll = (node: JSONContent): JSONContent => {
  if (!node.content || node.type === "paragraph" || node.type === "heading") return node
  const kids = node.content.map(absorbAll)
  const content = absorbCaptions(kids)
  // Against `kids`, which `map` always makes anew: against the old list every
  // note read as changed, and was rewritten whole each time it opened.
  return content === kids && kids.every((kid, at) => kid === node.content![at]) ? node : { ...node, content }
}

/** A captioned block's Markdown: itself, then its caption as the italic line under it. */
export const captioned = (markdown: string, node: JSONContent): string =>
  node.attrs?.caption ? `${markdown}\n\n*${String(node.attrs.caption).replace(/([*_])/g, "\\$1")}*` : markdown

/** The caption being written in each editor: its small editor, and where its line stands now. */
const writing = new WeakMap<EditorView, { field: WordsField; at: () => number | undefined }>()
/** Each such caption's widget, so its small editor goes when the widget does. */
const fields = new WeakMap<HTMLElement, { field: WordsField; view: EditorView }>()
/** Where the click that opened a caption landed in its words: the caret starts there. */
let clicked: { x: number; y: number } | null = null

/**
 * Go into the caption of the media at `pos`, a new one if it has none. A caption already being written elsewhere on
 * the page is kept first: it is taken away as this one opens, and its words went with it.
 */
function enter(view: EditorView, pos: number, at: { x: number; y: number } | null = null): void {
  if (!view.editable) return
  const open = writing.get(view)
  const now = key.getState(view.state)?.editing
  const from = open && now != null && now !== pos ? open.at() : undefined
  if (open && from != null) leave(view, from, open.field.text())
  clicked = at
  view.dispatch(view.state.tr.setMeta(key, pos))
}

/** Write a caption for the media at `pos`, or go back into the one it has. */
export function startCaption(editor: Editor, pos: number): void {
  enter(editor.view, pos)
}

/** The media that ends where a caption sits. */
const mediaBefore = (state: EditorState, at: number): { pos: number; node: NonNullable<ReturnType<EditorState["doc"]["nodeAt"]>> } | null => {
  const node = state.doc.resolve(at).nodeBefore
  return node && MEDIA.has(node.type.name) ? { pos: at - node.nodeSize, node } : null
}

/** A caption's words as they are kept: one line; an empty one is no caption. */
const kept = (text: string): string | null => text.replace(/\s+/g, " ").trim() || null

/**
 * Leave the caption: keep its words (an empty one goes), then go where asked.
 * "below" is Enter, a new line under the media; "media" selects the media; "on" is the line after it, where there
 * is one (→ at the caption's end, ↓, Vim's j). Left from Vim's normal mode inside it, the page is in normal mode too.
 */
function leave(view: EditorView, at: number, text: string, then?: "below" | "media" | "on", normal = false): void {
  const media = mediaBefore(view.state, at)
  if (!media) return
  const value = kept(text)
  const tr = view.state.tr.setMeta(key, null)
  if (value !== (media.node.attrs.caption ?? null)) tr.setNodeAttribute(media.pos, "caption", value)
  const next = then === "on" ? Selection.findFrom(tr.doc.resolve(at), 1, true) : null
  if (then === "below") {
    tr.insert(at, view.state.schema.nodes.paragraph.create())
    tr.setSelection(TextSelection.create(tr.doc, at + 1))
  } else if (next) tr.setSelection(next)
  else if (then) tr.setSelection(NodeSelection.create(tr.doc, media.pos))
  const vim = vimPluginKey.getState(view.state)
  if (then && then !== "below" && normal && vim?.enabled && vim.mode !== "normal") tr.setMeta(vimPluginKey, { mode: "normal", visualAnchor: null, visualHead: null, pendingJ: null })
  view.dispatch(tr.scrollIntoView())
  if (!then) return
  view.focus()
  // A new line is for writing on, in vim too.
  if (then === "below") (view.dom as HTMLElement & { editor?: Editor }).editor?.commands.enterInsertMode?.()
}

/** The caption's words kept while it is still being written: the window lost the keys, or its page closed under it. */
function keep(view: EditorView, at: number, text: string, field: WordsField | null): void {
  if (view.isDestroyed) return
  const media = mediaBefore(view.state, at)
  const value = kept(text)
  if (!media || value === (media.node.attrs.caption ?? null)) return
  view.dispatch(view.state.tr.setNodeAttribute(media.pos, "caption", value))
  field?.focus()
}

/**
 * The line under the media. At rest: its words, plain. Being written: the same line with the small editor in it
 * (words-field.ts), so a caption keys as a note does, Vim and all, as a margin note is written.
 */
function captionView(editor: Editor, view: EditorView, getPos: () => number | undefined, caption: string, write: boolean): HTMLElement {
  const media = mediaBefore(view.state, getPos() ?? 0)?.node
  const wrap = document.createElement("div")
  wrap.className = "mf-caption mf-caption-look"
  wrap.dataset.of = media?.type.name ?? ""
  const align = media?.attrs.align
  if (align) wrap.dataset.align = align
  if (media?.attrs.width) wrap.style.width = media.attrs.width
  const field = document.createElement("div")
  field.className = "mf-caption-text"
  field.textContent = caption
  field.dataset.placeholder = "Write a caption"
  field.setAttribute("role", "textbox")
  field.setAttribute("aria-placeholder", "Write a caption")
  wrap.append(field)
  if (!write) {
    // A press on the line goes into it, the caret where its words were pressed.
    if (view.editable)
      field.addEventListener("mousedown", (event) => {
        const found = mediaBefore(view.state, getPos() ?? 0)
        if (event.button !== 0 || !found) return
        event.preventDefault()
        enter(view, found.pos, { x: event.clientX, y: event.clientY })
      })
    return wrap
  }
  wrap.setAttribute("data-writing", "")
  const opened: WordsField | null = openWordsField(editor, field, {
    text: caption,
    label: "Caption",
    placeholder: "Write a caption",
    line: true,
    what: "A caption",
    onLeave: (words, how, normal) => {
      const at = getPos()
      // ↵ is a new line under the picture; → at its end, ↓ and j go on to the line after; the caret taken elsewhere
      // leaves it where it went; every other way out is back on the picture.
      if (at != null) leave(view, at, words, how === "enter" ? "below" : how === "down" ? "on" : how === "away" ? undefined : "media", normal)
    },
    onKeep: (words, gone) => {
      const at = getPos()
      if (at != null) keep(view, at, words, gone ? null : opened)
    },
  })
  if (!opened) return wrap
  fields.set(wrap, { field: opened, view })
  writing.set(view, { field: opened, at: getPos })
  // A frame later: the menu that asked for it gives the keys back to the editor as it closes. The caret where its
  // words were pressed, else at the end of what is there, ready to add to it.
  const at = clicked
  clicked = null
  requestAnimationFrame(() => opened.focus(at))
  return wrap
}

/** Every caption, and the empty one being written, as a line under its media. */
function decorate(editor: Editor, state: EditorState, editing: number | null): DecorationSet {
  const found: Decoration[] = []
  state.doc.descendants((node, pos) => {
    if (node.isTextblock) return false
    if (!MEDIA.has(node.type.name)) return true
    const caption = String(node.attrs.caption ?? "")
    // A video's frame swallows clicks, so a YouTube one always has its line,
    // shown when the pointer is near: the way to start a caption there.
    if (caption || pos === editing || node.type.name === "youtube") {
      const end = pos + node.nodeSize
      found.push(
        Decoration.widget(end, (view, getPos) => captionView(editor, view, getPos, caption, pos === editing), {
          side: -1,
          // Known by its words, not its place, and the one being written by that alone: never made again under the
          // writer, whatever is typed in it or changes in the lines above it.
          key: `caption:${pos === editing ? "writing" : caption}:${node.attrs.align ?? ""}:${node.attrs.width ?? ""}`,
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
    return false
  })
  return DecorationSet.create(state.doc, found)
}

/**
 * Captions under pictures and videos. The words live on the media's own node,
 * so they move, copy and delete with it; in Markdown they are the italic line
 * under it, which is how they were written before and still read anywhere.
 */
export const Caption = Extension.create({
  name: "caption",

  addGlobalAttributes() {
    // On the copied HTML as `data-caption`, so a picture pasted into another
    // note keeps its words. Nothing draws it: the line under is a decoration.
    return [
      {
        types: [...MEDIA],
        attributes: {
          caption: {
            default: null,
            // A web page's <figure> writes it as the <figcaption> beside the picture.
            parseHTML: (element) =>
              element.getAttribute("data-caption") || element.closest("figure")?.querySelector("figcaption")?.textContent?.replace(/\s+/g, " ").trim() || null,
            renderHTML: ({ caption }) => (caption ? { "data-caption": caption } : {}),
          },
        },
      },
    ]
  },

  // A note saved with the italic line opens with a real caption. Not an edit:
  // nothing to undo, nothing to save until you change something.
  onCreate() {
    const { editor } = this
    const json = editor.getJSON()
    const fixed = absorbAll(json)
    if (fixed === json) return
    const doc = editor.schema.nodeFromJSON(fixed)
    editor.view.dispatch(editor.state.tr.replaceWith(0, editor.state.doc.content.size, doc.content).setMeta("addToHistory", false).setMeta("preventUpdate", true))
  },

  // ⌥⌘M, Notion's key for it, as the grip's "Caption" says: a picked picture, video or file gets its line to write in.
  addKeyboardShortcuts() {
    return {
      "Mod-Alt-m": ({ editor }) => {
        const { selection, doc } = editor.state
        const node = doc.nodeAt(selection.from)
        if (!node || !MEDIA.has(node.type.name) || isAudio(node) || selection.to !== selection.from + node.nodeSize) return false
        startCaption(editor, selection.from)
        return true
      },
    }
  },

  addProseMirrorPlugins() {
    const editor = this.editor
    return [
      new Plugin<State>({
        key,
        state: {
          init: (_, state) => ({ editing: null, set: decorate(editor, state, null) }),
          apply(tr, old, _, state) {
            const meta = tr.getMeta(key) as number | null | undefined
            if (meta === undefined && !tr.docChanged) return old
            // Words typed in a line: every caption only moves with the text.
            if (meta === undefined && old.editing == null && onlyWordsChanged(tr)) return { editing: null, set: old.set.map(tr.mapping, tr.doc) }
            const editing = meta !== undefined ? meta : old.editing == null ? null : tr.mapping.map(old.editing)
            return { editing, set: decorate(editor, state, editing) }
          },
        },
        props: { decorations: (state) => under(state.doc, key.getState(state)?.set) },
      }),
    ]
  },
})
