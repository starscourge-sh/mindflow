import { createElement } from "react"
import { createRoot, type Root } from "react-dom/client"
import type { NodeViewRendererProps } from "@tiptap/core"
import type { Node as PMNode } from "@tiptap/pm/model"
import type { NodeView } from "@tiptap/pm/view"
import { ReactNodeViewRenderer } from "@tiptap/react"

import { CodeControls, DiagramView } from "@/components/code/code-block-view"
import { JsonTree } from "@/components/code/json-tree"
import { jsonOf } from "@/lib/json-of"
import { EASING, still } from "@/lib/motion"
import { lazyRoot, tipped } from "@/lib/lazy-root"
import { stopLikeTiptap } from "@/lib/plain-node-view"

const isDiagram = (node: PMNode): boolean => node.attrs.language === "mermaid"

/**
 * A code block, drawn as plain elements rather than a React node view: a
 * React one per block cost the most of opening a note with many of them
 * ("Git Deep Dive" has 153). The language picker and copy button, which show
 * only on hover, are drawn by React once the pointer first comes over the
 * block. A ```mermaid block is a diagram, still drawn by React; changing a
 * block's language to or from mermaid draws it afresh as the other kind.
 *
 * The elements are the ones the React view made, classes and all, so every
 * rule written for it still holds: `.react-renderer.node-codeBlock` around
 * `.tiptap-code-block`, and the code inside a `<pre><code>`.
 */
export function codeBlockNodeView(props: NodeViewRendererProps): NodeView {
  if (isDiagram(props.node)) {
    return ReactNodeViewRenderer(DiagramView, {
      update: ({ newNode, updateProps }) => {
        if (!isDiagram(newNode)) return false
        updateProps()
        return true
      },
    })(props) as NodeView
  }

  const { editor, getPos } = props
  let node = props.node

  const dom = document.createElement("div")
  dom.className = "react-renderer node-codeBlock"
  const wrapper = document.createElement("div")
  wrapper.className = "tiptap-code-block"
  wrapper.setAttribute("data-node-view-wrapper", "")
  // Esc with the caret in the code picks the block (extensions/block-controls.ts), a Tab from its buttons:
  // the note's own Escape (let go of the note) waits for the next one (lib/menu-keys.ts caretTakesEscape).
  wrapper.setAttribute("data-takes-escape", "")
  wrapper.style.whiteSpace = "normal"
  const controls = document.createElement("div")
  controls.className = "tiptap-code-controls"
  controls.contentEditable = "false"
  // Code, codes and tables of names are not prose: no spelling squiggles under them.
  const pre = document.createElement("pre")
  pre.spellcheck = false
  // The file it is, in its header (as a code sample in docs names its file): its name shown once it has one, and
  // offered on hover until then. A click names it; Enter or a click away keeps it, Esc leaves it as it was.
  const name = document.createElement("div")
  name.className = "tiptap-code-name"
  name.contentEditable = "false"
  const nameButton = document.createElement("button")
  nameButton.type = "button"
  nameButton.className = "tiptap-code-name-button"
  const nameInput = document.createElement("input")
  nameInput.className = "tiptap-code-name-input"
  nameInput.spellcheck = false
  nameInput.placeholder = "File name"
  nameInput.setAttribute("aria-label", "File name")
  name.append(nameButton)
  // Numbers beside the lines, in a column of their own outside the code: never selected, never copied.
  const gutter = document.createElement("span")
  gutter.className = "tiptap-code-lines"
  gutter.contentEditable = "false"
  gutter.setAttribute("aria-hidden", "true")
  const code = document.createElement("code")
  code.setAttribute("data-node-view-content", "")
  // Lines kept whole, as the block's rule says (haligtree-editor.scss): wrapped, a text diagram's columns fell apart (28 Nov).
  code.style.whiteSpace = "pre"
  const contentDOM = document.createElement("div")
  contentDOM.setAttribute("data-node-view-content-react", "")
  contentDOM.style.whiteSpace = "inherit"
  code.append(contentDOM)
  pre.append(gutter, code)
  // Its words as a tree when they are JSON (json-tree.tsx): drawn beside the code, one of the two shown at a time.
  const treeHost = document.createElement("div")
  treeHost.className = "mf-json-host"
  treeHost.contentEditable = "false"
  wrapper.append(name, controls, pre, treeHost)
  dom.append(wrapper)

  // The colour attributes are carried by hand: a node view builds its own
  // elements, so the ones the schema renders onto every other block never
  // reach this one, and colouring a code block did nothing.
  const paint = (): void => {
    for (const [name, attr] of [["data-background", "backgroundColor"], ["data-color", "textColor"]] as const) {
      const value = node.attrs[attr]
      if (value == null) pre.removeAttribute(name)
      else pre.setAttribute(name, String(value))
    }
  }
  paint()

  const setAttrs = (attrs: Record<string, unknown>, history = true): void => {
    const at = getPos()
    if (typeof at !== "number") return
    editor.chain().command(({ tr }) => {
      tr.setNodeMarkup(at, undefined, { ...node.attrs, ...attrs })
      if (!history) tr.setMeta("addToHistory", false)
      return true
    }).run()
  }
  const fileName = (): string => (typeof node.attrs.fileName === "string" ? node.attrs.fileName : "")
  let naming = false
  const showName = (): void => {
    const named = fileName()
    wrapper.toggleAttribute("data-named", !!named || naming)
    nameButton.textContent = named || "Name it"
    nameButton.toggleAttribute("data-empty", !named)
    nameButton.setAttribute("aria-label", named ? `File name: ${named}. Click to rename` : "Name this file")
  }
  const startNaming = (): void => {
    if (!editor.isEditable || naming) return
    naming = true
    nameInput.value = fileName()
    nameButton.replaceWith(nameInput)
    showName()
    nameInput.focus()
    nameInput.select()
  }
  const endNaming = (keep: boolean): void => {
    if (!naming) return
    naming = false
    const next = nameInput.value.trim()
    nameInput.replaceWith(nameButton)
    if (keep && next !== fileName()) setAttrs({ fileName: next || null })
    showName()
    if (keep) editor.commands.focus()
  }
  nameButton.addEventListener("click", startNaming)
  nameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") (event.preventDefault(), endNaming(true))
    else if (event.key === "Escape") (event.preventDefault(), event.stopPropagation(), endNaming(false))
  })
  nameInput.addEventListener("blur", () => endNaming(true))
  showName()

  const numberLines = (): void => {
    const on = !!node.attrs.lineNumbers
    wrapper.toggleAttribute("data-line-numbers", on)
    if (!on) return void (gutter.textContent = "")
    const lines = node.textContent.split("\n").length
    if (gutter.childElementCount === lines) return
    gutter.replaceChildren(...Array.from({ length: lines }, (_, at) => Object.assign(document.createElement("span"), { textContent: String(at + 1) })))
  }
  numberLines()

  // Wrapped, long lines break inside the box; the "Wrap lines" button shows in the header only while it applies: a
  // line runs past the box's edge, or the block is wrapped already (so it can be turned back off).
  let overflows = false
  const wrapLines = (): void => {
    const on = !!node.attrs.wrapLines
    wrapper.toggleAttribute("data-wrap-lines", on)
    code.style.whiteSpace = on ? "pre-wrap" : "pre"
    const now = !on && pre.scrollWidth > pre.clientWidth + 1
    if (now !== overflows) (overflows = now, drawn.redraw())
  }
  // First run at the observer's first news, after the controls below exist and before the block is painted.
  // The name gets the header's room the controls leave, measured: a fixed guess (100% less 13rem) let "Name it" stand
  // on "Auto detect" in a narrow block (a table cell, a quote, a column; editor-stress break-paste, 18 Dec). Too
  // little room for a word, it steps out.
  const roomForName = (): void => {
    const room = wrapper.clientWidth - controls.offsetWidth - 24
    name.style.maxWidth = `${Math.max(0, room)}px`
    name.toggleAttribute("data-no-room", room < 56)
  }
  const measure = new ResizeObserver(() => (wrapLines(), roomForName()))
  measure.observe(pre)
  measure.observe(controls)

  // JSON words open as a tree, the top level open and the rest folded, so a long paste takes a few lines; "Code" in
  // the header shows the words to edit, remembered on the block (jsonView). Words that stop being JSON lose the
  // switch and stay words; JSON again, the switch comes back on Code. The caret come into the words some other way
  // (the arrow keys, a search) shows them while it is there, so nothing is ever typed out of sight.
  let text = node.textContent
  let json = jsonOf(text)
  let editing = false
  // A note that cannot be changed (a reader, a past version) still switches, for this look only.
  let ownView: "tree" | "code" | null = null
  let shown: "tree" | "code" | null = null
  let root: Root | null = null
  let drawnFor: object | null = null
  let wake = 0
  let drawnWake = 0
  let failed = false
  const view = (): "tree" | "code" | null => {
    if (!json || failed) return null
    if (editing) return "code"
    return ownView ?? (node.attrs.jsonView === "code" ? "code" : "tree")
  }
  const leave = (): void => {
    const at = getPos()
    if (typeof at === "number") editor.chain().focus().setNodeSelection(at).run()
  }
  // The height the block had before a switch to the tree, held until React has laid the tree out (onLaid).
  let held: number | null = null
  /** From `from` to the block's height now, gliding; the side coming in fades up. */
  const glide = (from: number): void => {
    held = null
    wrapper.style.height = ""
    wrapper.style.overflow = ""
    const to = wrapper.getBoundingClientRect().height
    if (Math.abs(to - from) < 2) return
    wrapper.style.overflow = "hidden"
    const moving = wrapper.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 180, easing: EASING })
    ;(shown === "tree" ? treeHost : pre).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: EASING })
    moving.onfinish = moving.oncancel = () => void (wrapper.style.overflow = "")
  }
  const onLaid = (): void => {
    if (held == null) return
    const from = held
    held = null
    glide(from)
  }
  /** Draws the tree if it is behind the words or the keys; says whether React has a drawing on its way. */
  const drawTree = (): boolean => {
    if (!json || (drawnFor === json && drawnWake === wake)) return false
    // A tree that cannot be drawn leaves the block on its words, with no switch: never an empty panel where they were.
    root ??= createRoot(treeHost, {
      onUncaughtError: (error) => {
        console.error("The JSON tree could not be drawn", error)
        failed = true
        show()
        drawn.redraw()
      },
    })
    drawnFor = json
    drawnWake = wake
    root.render(tipped(() => createElement(JsonTree, { value: json!, onLeave: leave, wake, onLaid })))
    return true
  }
  /** Tree or words, the block's height gliding from one to the other. */
  const show = (): void => {
    const next = view()
    wrapper.toggleAttribute("data-json", next !== null)
    const from = next !== shown && shown && dom.isConnected && !still() ? wrapper.getBoundingClientRect().height : null
    const drawing = next === "tree" && drawTree()
    if (next === shown) return
    shown = next
    wrapper.toggleAttribute("data-json-tree", next === "tree")
    if (from == null) return
    // A tree React has yet to lay out: the block keeps its height until it has, then glides (never a frame of an
    // empty panel and then a jump).
    if (drawing) {
      held = from
      wrapper.style.height = `${from}px`
      wrapper.style.overflow = "hidden"
    } else glide(from)
  }
  const inside = (): boolean => {
    const at = getPos()
    if (typeof at !== "number" || !editor.view.hasFocus()) return false
    const { from, to } = editor.state.selection
    return from > at && to < at + node.nodeSize
  }
  const caret = (): void => {
    const now = inside()
    if (now === editing) return
    editing = now
    show()
    drawn.redraw()
  }
  const away = (): void => {
    if (!editing) return
    editing = false
    show()
    drawn.redraw()
  }
  // Heard only while the words are JSON: a note of 150 code blocks has no 150 listeners on every caret move.
  let heard = false
  const hear = (on: boolean): void => {
    if (on === heard) return
    heard = on
    if (on) editor.on("selectionUpdate", caret).on("focus", caret).on("blur", away)
    else editor.off("selectionUpdate", caret).off("focus", caret).off("blur", away)
  }
  const setView = (to: "tree" | "code"): void => {
    if (editor.isEditable) setAttrs({ jsonView: to === "code" ? "code" : null }, false)
    else ownView = to
    const at = getPos()
    if (to === "code" && editor.isEditable && typeof at === "number") {
      // Into the words, at their end, to edit them.
      editor.chain().focus().setTextSelection(at + 1 + node.content.size).run()
    } else if (to === "tree") {
      editing = false
      // The keys go back to the tree: to the row chosen before, else its first.
      wake++
    }
    show()
    drawn.redraw()
  }
  hear(!!json)

  const setLanguage = (language: string | null): void => {
    const at = getPos()
    if (typeof at !== "number") return
    editor.chain().command(({ tr }) => {
      tr.setNodeMarkup(at, undefined, { ...node.attrs, language })
      return true
    }).run()
  }
  const drawn = lazyRoot(controls, wrapper, () => createElement(CodeControls, {
    language: node.attrs.language ?? "",
    code: node.textContent,
    setLanguage,
    lineNumbers: !!node.attrs.lineNumbers,
    setLineNumbers: (on: boolean) => setAttrs({ lineNumbers: on }),
    wrap: !!node.attrs.wrapLines,
    canWrap: overflows || !!node.attrs.wrapLines,
    setWrap: (on: boolean) => setAttrs({ wrapLines: on }),
    named: !!fileName(),
    nameFile: startNaming,
    view: view(),
    setView,
  }))
  show()

  return {
    dom,
    contentDOM,
    update(next) {
      if (next.type !== node.type || isDiagram(next)) return false
      const changed = next.attrs !== node.attrs || !next.content.eq(node.content)
      node = next
      if (changed) {
        if (node.textContent !== text) {
          text = node.textContent
          json = jsonOf(text)
          hear(!!json)
          // Read now, not at the selection's own news after this: words pasted into the block are JSON with the
          // caret still in them, and the tree is not drawn only to give way to the words at once.
          editing = !!json && inside()
        }
        show()
        paint()
        numberLines()
        wrapLines()
        if (!naming) showName()
        drawn.redraw()
      }
      return true
    },
    // The controls own their clicks and keys; the code is ProseMirror's.
    // The tree owns everything inside it too: its rows, its search and its keys.
    stopEvent: (event) => treeHost.contains(event.target as Node) || stopLikeTiptap(event, dom, contentDOM, node),
    ignoreMutation(mutation) {
      if (mutation.type === "selection") return false
      if (mutation.target === contentDOM && mutation.type === "attributes") return true
      return !contentDOM.contains(mutation.target)
    },
    destroy: () => {
      measure.disconnect()
      drawn.destroy()
      hear(false)
      const gone = root
      root = null
      // Not inside ProseMirror's own update, which may be inside a React render (as lazyRoot's).
      if (gone) setTimeout(() => gone.unmount())
    },
  }
}
