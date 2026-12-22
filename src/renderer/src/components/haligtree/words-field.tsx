import { useEffect, useRef } from "react"
import { ReactRenderer } from "@tiptap/react"
import type { Editor } from "@tiptap/core"
import { undoDepth } from "@tiptap/pm/history"

import { PlainField } from "@/components/haligtree/presets"
import { toast } from "@/components/haligtree/ui"
import { vimPluginKey } from "@/extensions/vim-mode"
import { drawWith, fieldChanged, fieldIn, setFieldIn, type Leave, type WordsFieldAsk } from "@/extensions/words-field"
import { isKey, keySaid } from "@/lib/keys"

/** What the field and the widget that holds it both read: the editor once it is there, its words, and whether it was left. */
type Live = { inner: Editor | null; text: string; done: boolean; wanted: { at?: { x: number; y: number } | null } | null }

/**
 * The caret where a click landed; with no place given, at the end of the words, ready to add to them; asked only to
 * come back (`undefined`), where it was. Never scrolling the page: the field stands where the person just acted, and
 * the focus's own scroll moved the page under the pointer, 11 to 429px, every note, picture and sticker with it, and
 * left it there after Esc (editor-stress crowd, 18 Dec: a click in the margin beside a line near the window's foot).
 */
const still = { scrollIntoView: false }
const place = (one: Editor, at?: { x: number; y: number } | null): void => {
  if (at === undefined) return void one.commands.focus(null, still)
  const found = at ? one.view.posAtCoords({ left: at.x, top: at.y }) : null
  if (found) one.chain().focus(null, still).setTextSelection(found.pos).run()
  else one.commands.focus("end", still)
}

/** A picture (any file) with no words beside it: what a field of words cannot hold. */
const onlyFiles = (data: DataTransfer | null): boolean =>
  !!data && (data.files.length > 0 || [...data.items].some((one) => one.kind === "file")) && !data.getData("text/plain")

/**
 * A margin note or a caption being written (extensions/words-field.ts says why): the one editor's plain field, with
 * the keys a writer expects of a small note beside the page.
 *
 * Vim off, or in insert mode: typing writes; ↵ is done; ⇧↵ a new line (not in a caption); Tab and Esc are done; → at
 * the very end and ↓ on the last line go on into the page; ⌘Z takes back what was typed a step at a time, and with
 * nothing left leaves; ⌫ in an empty field leaves it empty, so the note goes.
 * Vim on: it opens in insert mode (asking for a note is asking to write). Esc, or the jk chord, goes to normal mode
 * inside it, where every motion and operator works on its words; from there Esc, ↵, or j on the last line leaves.
 */
function Field({ page, ask, live }: { page: Editor; ask: WordsFieldAsk; live: Live }): React.JSX.Element {
  const wrap = useRef<HTMLDivElement>(null)
  const here = useRef(false)
  const leave = (how: Leave): void => {
    if (live.done) return
    live.done = true
    const vim = live.inner && !live.inner.isDestroyed ? vimPluginKey.getState(live.inner.state) : null
    ask.onLeave(live.text, how, !!vim?.enabled && vim.mode !== "insert")
  }
  useEffect(() => {
    here.current = true
    if (live.inner && !live.inner.isDestroyed) setFieldIn(page, live.inner)
    const el = wrap.current
    // A picture pasted or dropped on it is refused out loud, before the editor inside sees it: a note of words holds
    // none, and doing nothing looked like a paste that failed.
    const refuse = (event: ClipboardEvent | DragEvent): void => {
      if (!onlyFiles("clipboardData" in event ? event.clipboardData : event.dataTransfer)) return
      event.preventDefault()
      event.stopPropagation()
      toast(`${ask.what} holds words only.`, undefined, "info")
    }
    el?.addEventListener("paste", refuse, true)
    el?.addEventListener("drop", refuse, true)
    return () => {
      here.current = false
      el?.removeEventListener("paste", refuse, true)
      el?.removeEventListener("drop", refuse, true)
      if (fieldIn(page) === live.inner) setFieldIn(page, null)
      // Taken away while still being written (its page closed under it): its words are kept. A turn on, which tells
      // a real going from a development run's put away and straight back (StrictMode).
      queueMicrotask(() => {
        if (here.current || live.done) return
        live.done = true
        ask.onKeep(live.text, true)
      })
    }
  }, [page, ask, live])

  const keys = (event: KeyboardEvent): void => {
    const one = live.inner
    if (!one || one.isDestroyed || event.isComposing) return
    const vim = vimPluginKey.getState(one.state)
    const normal = !!vim?.enabled && vim.mode !== "insert"
    // A command half typed (a count, an operator, r or f waiting for its letter) is Vim's to finish.
    if (normal && vim && (vim.count || vim.operator || vim.pendingG || vim.pendingZ || vim.pendingTextObject || vim.pendingFind || vim.pendingReplace)) return
    const meta = event.metaKey || event.ctrlKey
    const take = (how: Leave): void => (event.preventDefault(), leave(how))
    const { selection, doc } = one.state
    if (event.key === "Enter" && !meta && !event.altKey) {
      if (!event.shiftKey) return take("enter")
      // ⇧↵: a new line in the note; a caption holds one.
      event.preventDefault()
      if (!ask.line && !normal) one.commands.splitBlock()
      return
    }
    if (event.key === "Escape") return take("escape")
    if (event.key === "Tab" && !meta && !event.altKey) return take("tab")
    if (meta && !event.shiftKey && !event.altKey && keySaid(event) === "z" && undoDepth(one.state) === 0) return take("undo")
    if (meta || event.altKey || event.shiftKey || !selection.empty) return
    if (event.key === "Backspace" && !normal && !doc.textContent && doc.childCount === 1) return take("empty")
    if (event.key === "ArrowRight" && selection.head >= doc.content.size - 1) return take("down")
    const down = event.key === "ArrowDown" || (isKey(event, "J") && vim?.enabled && vim.mode === "normal")
    if (down && selection.$head.parent === doc.lastChild && one.view.endOfTextblock("down")) return take("down")
  }

  return (
    <div ref={wrap}>
      <PlainField
        value={ask.text}
        label={ask.label}
        placeholder={ask.placeholder}
        line={ask.line}
        vimStart="insert"
        onChange={(text) => void (live.text = text)}
        onKey={keys}
        onLeave={() => {
          if (live.done) return
          // The whole window gone to the back: you come back to the same note, its words kept meanwhile.
          if (!document.hasFocus()) return ask.onKeep(live.text, false)
          leave("away")
        }}
        onEditor={(one) => {
          live.inner = one
          setFieldIn(page, one)
          one.on("transaction", fieldChanged)
          one.on("focus", fieldChanged)
          one.on("blur", fieldChanged)
          if (live.wanted) place(one, live.wanted.at)
          live.wanted = null
        }}
      />
    </div>
  )
}

// The extensions ask for a field (extensions/words-field.ts); this is how one is drawn, in the page's own React tree
// (TipTap's renderer, as a note shown in a note is), so it has the page's settings and menus around it.
drawWith((page, host, ask) => {
  const live: Live = { inner: null, text: ask.text, done: false, wanted: null }
  const renderer = new ReactRenderer(Field, { editor: page, props: { page, ask, live }, className: "mf-words-field" })
  renderer.element.setAttribute("data-words-field", "")
  host.replaceChildren(renderer.element)
  return {
    focus: (at) => {
      const one = live.inner
      if (!one || one.isDestroyed) return void (live.wanted = { at })
      place(one, at)
    },
    text: () => live.text,
    destroy: () => {
      live.done = true
      if (fieldIn(page) === live.inner) setFieldIn(page, null)
      renderer.destroy()
    },
  }
})
