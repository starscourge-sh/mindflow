import { Extension } from "@tiptap/core"
import type { Node as PMNode, Slice } from "@tiptap/pm/model"
import { NodeSelection, Plugin, PluginKey } from "@tiptap/pm/state"
import type { EditorView } from "@tiptap/pm/view"

/**
 * Two gestures on blocks, as Notion and Capacities have them:
 *
 * - Lines dragged onto a toggle's own line go INSIDE it, at the end, and the
 *   toggle opens to show them. Dropped anywhere else they move as usual.
 * - Words picked, then a web address or a note link pasted: the words become
 *   that link, keeping what they say.
 */

/** The toggle whose own line (its summary) is under the pointer, if any. */
function toggleUnder(view: EditorView, x: number, y: number): { pos: number; node: PMNode } | null {
  const element = document.elementFromPoint(x, y)
  const summary = element?.closest?.('[data-type="details"] summary, [data-type="details"] > button')
  const details = summary?.closest('[data-type="details"]')
  if (!details || !view.dom.contains(details)) return null
  let pos: number
  try {
    pos = view.posAtDOM(details, 0)
  } catch {
    return null
  }
  // Either just before the toggle or just inside it: look at both.
  const before = view.state.doc.nodeAt(pos)
  if (before?.type.name === "details") return { pos, node: before }
  const $at = view.state.doc.resolve(Math.max(0, Math.min(pos, view.state.doc.content.size)))
  for (let depth = $at.depth; depth > 0; depth--) {
    const node = $at.node(depth)
    if (node.type.name === "details") return { pos: $at.before(depth), node }
  }
  return null
}

const HOVER = "is-drop-into"
let lit: Element | null = null
const light = (element: Element | null): void => {
  if (lit === element) return
  lit?.classList.remove(HOVER)
  lit = element
  lit?.classList.add(HOVER)
}

function dropInto(view: EditorView, event: DragEvent, slice: Slice, moved: boolean): boolean {
  light(null)
  const target = toggleUnder(view, event.clientX, event.clientY)
  if (!target) return false
  const { state } = view
  const { selection } = state
  // A toggle dropped onto itself, or onto something inside it, stays put.
  if (moved && target.pos >= selection.from && target.pos < selection.to) return true
  const content = target.node.lastChild
  if (!content || content.type.name !== "detailsContent") return false
  // The end of the toggle's inside, before it is moved by what leaves.
  const end = target.pos + target.node.nodeSize - 2
  const tr = state.tr
  const dragging = (view as unknown as { dragging?: { node?: NodeSelection } | null }).dragging
  if (moved) {
    if (dragging?.node) dragging.node.replace(tr)
    else tr.deleteSelection()
  }
  const at = tr.mapping.map(end, -1)
  // An empty line left on its own inside a new toggle is dropped for what came.
  const inside = tr.doc.resolve(at).parent
  const lonely = inside.type.name === "detailsContent" && inside.childCount === 1 && inside.firstChild!.isTextblock && !inside.firstChild!.content.size
  if (lonely) tr.replace(at - inside.firstChild!.nodeSize, at, slice)
  else tr.replace(at, at, slice)
  const details = tr.mapping.map(target.pos)
  const node = tr.doc.nodeAt(details)
  if (node?.type.name === "details" && "open" in node.attrs && !node.attrs.open) tr.setNodeMarkup(details, undefined, { ...node.attrs, open: true })
  // Never scrolled to the caret: it lands under the pointer, and the caret may be far up the page (columns.ts dropBeside).
  view.dispatch(tr.setMeta("uiEvent", "drop"))
  view.focus()
  return true
}

// --- paste onto words

const WITH_ID = /^\[\[@([^|#\]]+)(?:#([^|\]]+))?\|([^\]]+)\]\]$/
const URL = /^(https?:\/\/|mailto:)\S+$/i

function pasteOnto(view: EditorView, event: ClipboardEvent): boolean {
  const { state } = view
  const { from, to, empty, $from, $to } = state.selection
  if (empty || !$from.sameParent($to) || !$from.parent.isTextblock || $from.parent.type.spec.code) return false
  const pasted = event.clipboardData?.getData("text/plain").trim() ?? ""
  const words = state.doc.textBetween(from, to).trim()
  if (!pasted || !words || pasted.includes("\n")) return false
  const note = WITH_ID.exec(pasted)
  if (note && state.schema.nodes.noteLink) {
    const [, id, heading = "", label] = note
    const link = state.schema.nodes.noteLink.create({ id, label, heading: heading.trim(), text: words })
    view.dispatch(state.tr.replaceWith(from, to, link).scrollIntoView())
    return true
  }
  if (URL.test(pasted) && state.schema.marks.link) {
    view.dispatch(state.tr.addMark(from, to, state.schema.marks.link.create({ href: pasted })).scrollIntoView())
    return true
  }
  return false
}

export const BlockGestures = Extension.create({
  name: "blockGestures",
  // Before the editor's own paste and drop handling.
  priority: 1000,

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("blockGestures"),
        // Caught on the way down, before the toggle's own view, which keeps
        // drag events inside it from ever reaching the editor.
        view: (view) => {
          type Dragging = { slice: Slice; move: boolean } | null
          const held = (): Dragging => (view as unknown as { dragging: Dragging }).dragging
          const over = (event: DragEvent): void => {
            const target = held() && toggleUnder(view, event.clientX, event.clientY)
            light(target ? (view.nodeDOM(target.pos) as Element | null) : null)
            if (target) event.preventDefault()
          }
          const drop = (event: DragEvent): void => {
            const dragging = held()
            if (!dragging || !toggleUnder(view, event.clientX, event.clientY)) return light(null)
            if (!dropInto(view, event, dragging.slice, dragging.move && !event.altKey)) return
            event.preventDefault()
            event.stopPropagation()
            ;(view as unknown as { dragging: Dragging }).dragging = null
          }
          const leave = (event: DragEvent): void => void (!view.dom.contains(event.relatedTarget as Node | null) && light(null))
          const end = (): void => light(null)
          view.dom.addEventListener("dragover", over, true)
          view.dom.addEventListener("drop", drop, true)
          view.dom.addEventListener("dragleave", leave, true)
          view.dom.addEventListener("dragend", end, true)
          return {
            destroy: () => {
              view.dom.removeEventListener("dragover", over, true)
              view.dom.removeEventListener("drop", drop, true)
              view.dom.removeEventListener("dragleave", leave, true)
              view.dom.removeEventListener("dragend", end, true)
            },
          }
        },
        props: {
          handlePaste: (view, event) => pasteOnto(view, event),
        },
      }),
    ]
  },
})
