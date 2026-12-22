import { Extension, type Editor, type JSONContent } from "@tiptap/core"
import { NodeSelection, Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state"
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view"

import { onlyWordsChanged } from "@/lib/tiptap-utils"
import { keySaid } from "@/lib/keys"
import { isAudio } from "@/lib/transcribe"
import { under } from "./block-room"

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

/** Write a caption for the media at `pos`, or go back into the one it has. */
export function startCaption(editor: Editor, pos: number): void {
  if (editor.view.editable) editor.view.dispatch(editor.state.tr.setMeta(key, pos))
}

/** The media that ends where a caption sits. */
const mediaBefore = (state: EditorState, at: number): { pos: number; node: NonNullable<ReturnType<EditorState["doc"]["nodeAt"]>> } | null => {
  const node = state.doc.resolve(at).nodeBefore
  return node && MEDIA.has(node.type.name) ? { pos: at - node.nodeSize, node } : null
}

/**
 * Leave the caption: keep its words (an empty one goes), then go where asked.
 * "below" is Enter, a new line under the media; "media" selects the media.
 */
function leave(view: EditorView, at: number, text: string, then?: "below" | "media"): void {
  const media = mediaBefore(view.state, at)
  if (!media) return
  const value = text.replace(/\s+/g, " ").trim() || null
  const tr = view.state.tr.setMeta(key, null)
  if (value !== (media.node.attrs.caption ?? null)) tr.setNodeAttribute(media.pos, "caption", value)
  if (then === "below") {
    tr.insert(at, view.state.schema.nodes.paragraph.create())
    tr.setSelection(TextSelection.create(tr.doc, at + 1))
  } else if (then === "media") tr.setSelection(NodeSelection.create(tr.doc, media.pos))
  view.dispatch(tr.scrollIntoView())
  if (!then) return
  view.focus()
  // A new line is for writing on, in vim too.
  if (then === "below") (view.dom as HTMLElement & { editor?: Editor }).editor?.commands.enterInsertMode?.()
}

/**
 * The line under the media: its own small plain field, outside the document's text, typed in at once with the
 * ordinary thin caret, Vim or not. For a day (16 Dec) it was written in the app's editor as a margin note is
 * (words-field.ts), and a caption opened in Vim's block caret and stood centred under its picture: the owner, 17 Dec,
 * "honestly captions were ruined they were fine before". Margin notes keep the editor, for their Vim.
 */
function captionView(view: EditorView, getPos: () => number | undefined, caption: string, focus: boolean): HTMLElement {
  const media = mediaBefore(view.state, getPos() ?? 0)?.node
  const wrap = document.createElement("div")
  wrap.className = "mf-caption mf-caption-look"
  wrap.dataset.of = media?.type.name ?? ""
  const field = document.createElement("div")
  field.className = "mf-caption-text"
  field.textContent = caption
  field.dataset.placeholder = "Write a caption"
  field.spellcheck = true
  field.setAttribute("role", "textbox")
  field.setAttribute("aria-placeholder", "Write a caption")
  if (view.editable) field.contentEditable = "plaintext-only"
  wrap.append(field, followMedia(wrap, field))
  let done = false
  const finish = (then?: "below" | "media"): void => {
    if (done) return
    done = true
    const at = getPos()
    if (at != null) leave(view, at, field.textContent ?? "", then)
  }
  field.addEventListener("keydown", (event) => {
    if (event.isComposing) return
    const meta = event.metaKey || event.ctrlKey
    // Tab is done too, back on the picture: left to the browser it went to the next thing that takes the keyboard, the
    // links under the page, as it did from a margin note (the owner, 16 Dec: "why does tabbing jump me to the footer?").
    const tab = event.key === "Tab" && !meta && !event.altKey
    const then = event.key === "Enter" && !event.shiftKey ? "below" : event.key === "Escape" || tab || (event.key === "Backspace" && !field.textContent) ? "media" : null
    // The browser's own select all reaches for the whole note around it.
    if (!then && !(meta && keySaid(event) === "a")) return
    event.preventDefault()
    if (then) finish(then)
    else getSelection()?.selectAllChildren(field)
  })
  // The same line is kept when nothing about it changed, so each visit starts afresh.
  field.addEventListener("focus", () => (done = false))
  // Not when the whole window goes to the back: you come back to the same line.
  field.addEventListener("blur", () => document.hasFocus() && finish())
  if (focus)
    requestAnimationFrame(() => {
      field.focus()
      // At the end of what is there, ready to add to it.
      getSelection()?.selectAllChildren(field)
      getSelection()?.collapseToEnd()
    })
  return wrap
}

/**
 * Keeps a caption's words at the left edge of what it names, and as wide: measured from the picture as it is drawn, since
 * where one stands comes from more than its own size and side ("Pictures in notes", a column, a small pane, a log's row).
 * From those two alone, a centred picture with no size of its own had its caption at the column's edge (22 Dec). The line
 * returned is empty and as wide as the room there is: it changes only when the room does, never with the words.
 */
function followMedia(wrap: HTMLElement, field: HTMLElement): HTMLElement {
  const room = document.createElement("div")
  let watched: Element | null = null
  const sizes = new ResizeObserver(() => {
    const before = wrap.isConnected ? wrap.previousElementSibling : null
    const media = before?.classList.contains("react-renderer") ? before.firstElementChild : before
    if (media !== watched) {
      if (watched) sizes.unobserve(watched)
      if (media) sizes.observe(media)
      watched = media
    }
    if (!(media instanceof HTMLElement) || !media.offsetWidth) return
    field.style.setProperty("--mf-caption-from", `${media.offsetLeft - wrap.offsetLeft}px`)
    field.style.setProperty("--mf-caption-wide", `${media.offsetWidth}px`)
  })
  sizes.observe(room)
  return room
}

/** Every caption, and the empty one being written, as a line under its media. */
function decorate(state: EditorState, editing: number | null): DecorationSet {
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
        Decoration.widget(end, (view, getPos) => captionView(view, getPos, caption, pos === editing), {
          side: -1,
          // Known by its words, not its place, and the one being written by that alone: never made again under the
          // writer, whatever is typed in it or changes in the lines above it. Its side is in it, so one moved over is
          // measured again (followMedia); a new size is seen as it is drawn.
          key: `caption:${pos === editing ? "writing" : caption}:${node.attrs.align ?? ""}`,
          stopEvent: () => true,
          ignoreSelection: true,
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
    return [
      new Plugin<State>({
        key,
        state: {
          init: (_, state) => ({ editing: null, set: decorate(state, null) }),
          apply(tr, old, _, state) {
            const meta = tr.getMeta(key) as number | null | undefined
            if (meta === undefined && !tr.docChanged) return old
            // Words typed in a line: every caption only moves with the text.
            if (meta === undefined && old.editing == null && onlyWordsChanged(tr)) return { editing: null, set: old.set.map(tr.mapping, tr.doc) }
            const editing = meta !== undefined ? meta : old.editing == null ? null : tr.mapping.map(old.editing)
            return { editing, set: decorate(state, editing) }
          },
        },
        props: { decorations: (state) => under(state.doc, key.getState(state)?.set) },
      }),
    ]
  },
})
