import { useEffect, useImperativeHandle, useRef } from "react"
import type { Editor, JSONContent } from "@tiptap/core"
import { MarkButton } from "@/components/tiptap-ui/mark-button"
import { LinkPopover } from "@/components/tiptap-ui/link-popover"
import { ToolbarGroup, ToolbarSeparator } from "@/components/tiptap-ui-primitive/toolbar"
import { HaligtreeEditor, type HaligtreeEditorProps } from "@/components/haligtree/haligtree-editor"
import { vimPluginKey } from "@/extensions/vim-mode"
import { useFocusWhenShown } from "@/lib/reads-in"
import { findCaptures, findHeadings, follow } from "@/lib/capture-links"
import { tellTyped } from "@/lib/same-words"
import type { WordsTable } from "@/lib/notes"
import { takeTyped } from "@/extensions/typed-words"

/**
 * The editor, dressed for a few common jobs.
 *
 * Each of these is only a set of defaults over the one component: there is no
 * second editor underneath. Anything a preset sets can be overridden by passing
 * the prop yourself, and anything it leaves out keeps the full editor's
 * behaviour.
 */

/** The four marks a small box has room for. */
const MARKS = (
  <ToolbarGroup>
    {(["bold", "italic", "strike", "code"] as const).map((type) => (
      <MarkButton key={type} type={type} showTooltip={false} />
    ))}
  </ToolbarGroup>
)

/** The same, plus a link, for a box whose text can point somewhere. */
const MARKS_AND_LINK = (
  <>
    {MARKS}
    <ToolbarSeparator />
    <ToolbarGroup>
      <LinkPopover showTooltip={false} autoOpenOnLinkActive={false} />
    </ToolbarGroup>
  </>
)

/**
 * A field in a form: the field kind (lib/editor-kinds.ts) carries none of a
 * page's furniture, find among it because Mod-f listens on the whole window, so
 * one box that keeps it opens the find bar in every other box on the page at
 * once. No `/` menu and no Vim, either.
 */
const BARE = {
  kind: "field",
  slash: false,
  vim: false,
} as const

/**
 * A comment. Several paragraphs if it needs them, formatting on selection, and
 * none of the chrome a page carries around it.
 */
export function CommentEditor(props: HaligtreeEditorProps): React.JSX.Element {
  return (
    <HaligtreeEditor
      {...BARE}
      placeholder="Write a comment"
      marks={["bold", "italic", "strike", "code", "link"]}
      toolbar={{ fixed: false, selection: MARKS_AND_LINK }}
      {...props}
    />
  )
}

/** A description field. A comment with the `/` menu, since it holds real content. */
export function DescriptionEditor(props: HaligtreeEditorProps): React.JSX.Element {
  return (
    <CommentEditor placeholder="Add a description" slash {...props} />
  )
}

/**
 * One line, for a title or a message box. The schema holds a single paragraph,
 * so Return has nowhere to go and a paste of several blocks flattens into it.
 *
 * Built on the editor rather than on `CommentEditor`: the two share only the
 * chrome they switch off, and inheriting one from the other says a title is a
 * kind of comment, which it is not.
 */
export function LineEditor(props: HaligtreeEditorProps): React.JSX.Element {
  return (
    <HaligtreeEditor
      {...BARE}
      shape="line"
      placeholder="Title"
      // No link: a title is a name, not somewhere to point. Left out of the
      // marks as well as the toolbar, or it arrives by shortcut anyway.
      marks={["bold", "italic", "strike", "code"]}
      toolbar={{ fixed: false, selection: MARKS }}
      {...props}
    />
  )
}

/** Plain words as the editor's document: one paragraph a line, the empty ones kept. */
const plainDoc = (text: string, line: boolean): JSONContent => {
  const para = (words: string): JSONContent => (words ? { type: "paragraph", content: [{ type: "text", text: words }] } : { type: "paragraph" })
  return { type: "doc", content: line ? [para(text.replace(/\n+/g, " "))] : text.split("\n").map(para) }
}

/**
 * What a caller holds of a PlainField, shaped as the textarea it replaced was used: put the caret in it, take it out,
 * read its words, and place the caret (setSelectionRange, counted in characters with a line break as one).
 */
export type PlainHandle = {
  focus: () => void
  blur: () => void
  readonly value: string
  /** The words typed in it so far, given once (extensions/typed-words.ts): asked for as they are kept, before the field is cleared. */
  typed: () => string
  setSelectionRange: (from: number, to: number) => void
}

/**
 * The words of the field, a line a paragraph. A line broken inside a paragraph (⇧↵, or a pasted <br>) is a line too, and
 * in a one-line field a space: read as nothing, "Andrew" ⇧↵ "Maria" in a Week's People was kept as "AndrewMaria".
 */
const plainOf = (editor: Editor, line = false): string =>
  editor.state.doc.textBetween(0, editor.state.doc.content.size, "\n", (leaf) => leaf.type.name === "hardBreak" ? (line ? " " : "\n") : (leaf.type.spec.leafText?.(leaf) ?? ""))

/**
 * A field of plain words (a month's story, a thought under a note, a goal's log), written in the one editor, so it
 * keys as a note does: Vim when Vim is on, the same undo, selection and spelling. It hands back plain text, a line each
 * paragraph: on every change (`onChange`, for a field whose words the caller holds as `value`) and when the caret
 * leaves it (`onSave`). `line` holds one line, and Return leaves it. `onKey` sees a key before the editor does (Return
 * to keep, ↑ for what came before, Escape to put it away) and takes it by `preventDefault`; Escape goes to Vim first
 * while Vim has a use for it (leaving insert mode, cancelling a half-typed command).
 */
export function PlainField({ value, placeholder, label, line = false, journal = false, className = "", autoFocus = false, vimStart = "normal", style, handle, onChange, onSave, writes, onLeave, onKey, into, onEditor, ...rest }: {
  value: string
  /** A field summoned to write in (a thought, a log) starts Vim in insert mode, as quick capture does; a page's field in normal. */
  vimStart?: "normal" | "insert"
  placeholder: string
  label: string
  line?: boolean
  /** On a journal's page: a picture turned away says "The journal keeps words, not pictures or drawings" (lib/editor-kinds.ts). */
  journal?: boolean
  className?: string
  style?: React.CSSProperties
  autoFocus?: boolean
  handle?: React.Ref<PlainHandle | null>
  onChange?: (text: string) => void
  onSave?: (text: string) => void
  /** The note or Journal page its words are written on: those typed count there as they are kept (main/word-log.ts). */
  writes?: { table: WordsTable; id: string }
  /** The caret gone elsewhere (not into its own menus): a field that closes when left empty. */
  onLeave?: () => void
  onKey?: (event: KeyboardEvent) => void
  /** The words a line stands over (a note's, under its title): ↵ takes the caret on into them, as it does in a page of any writing app. */
  into?: () => Editor | null
  /** The editor its words are written in, once it is there: for a caller that asks more of it than its words (extensions/words-field.ts: its Vim mode, its undo). */
  onEditor?: (editor: Editor) => void
} & { [data: `data-${string}`]: string | boolean | undefined }): React.JSX.Element {
  const editor = useRef<Editor | null>(null)
  const kept = useRef(value)
  kept.current = value
  const changed = useRef(onChange)
  changed.current = onChange
  const keyed = useRef(onKey)
  keyed.current = onKey
  const under = useRef(into)
  under.current = into
  const made = useRef(onEditor)
  made.current = onEditor
  const save = (text: string): void => {
    if (writes) tellTyped(writes.table, writes.id, takeTyped(editor.current, true))
    onSave?.(text)
  }
  const saving = useRef(save)
  saving.current = save
  // The words as last typed, and the words last handed to `onSave`: a field taken away with the caret still in it (Back
  // with ⌘[, a key that changes the page) gets no blur, so what was typed since is kept as it goes, as a blur keeps it.
  const typed = useRef<string | null>(null)
  const sent = useRef<string | null>(null)
  // The words last handed to `onChange`, or laid in by the caller: only a step away from them is a change.
  const told = useRef(value)
  useEffect(() => () => {
    const text = typed.current?.trim()
    if (text === undefined || text === kept.current.trim() || text === sent.current) return
    saving.current(text)
  }, [])
  // The caller's words changed by the caller (cleared once kept, a thought put back to reword): laid in. Its own
  // typing comes back the same, and lays nothing in.
  useEffect(() => {
    const one = editor.current
    if (!one || one.isDestroyed || plainOf(one, line) === value) return
    one.commands.setContent(plainDoc(value, line), { emitUpdate: false })
    told.current = value
    typed.current = null
    // Still being written in (a thought put back to reword): the caret at the end of the words laid in, the focus left as it is.
    if (one.isFocused) one.commands.setTextSelection(one.state.doc.content.size - 1)
  }, [value, line])
  // Asked to take the focus on a page still unseen (a new note's or question's title, a card's question from ⌘K): it
  // takes it once the page is on show (lib/reads-in.tsx).
  useFocusWhenShown(() => void editor.current?.commands.focus("end"), () => !!editor.current?.isFocused, autoFocus)
  useImperativeHandle(handle, () => ({
    focus: () => void editor.current?.commands.focus(),
    blur: () => void editor.current?.commands.blur(),
    typed: () => takeTyped(editor.current, true),
    get value() {
      return editor.current ? plainOf(editor.current, line) : kept.current
    },
    setSelectionRange: (from: number, to: number) => {
      const one = editor.current
      if (!one) return
      // Characters to places in the document: each paragraph after the first starts two places on (its close and open).
      const place = (at: number): number => {
        let left = at
        let pos = one.state.doc.content.size - 1
        one.state.doc.forEach((block, offset) => {
          if (left < 0) return
          const size = block.textContent.length
          if (left <= size) (pos = offset + 1 + left), (left = -1)
          else left -= size + 1
        })
        return pos
      }
      one.chain().focus().setTextSelection({ from: place(from), to: place(to) }).run()
    }
  }), [])
  return (
    <div {...rest} data-plain-field={label} aria-label={label} className={`min-w-0 ${className}`} style={style}
      onBlur={(event) => {
        // Into its own menu or the selection bar: still being written.
        const into = event.relatedTarget as Element | null
        if (into && (event.currentTarget.contains(into) || into.closest("[role=menu], .tiptap-suggestion-popup"))) return
        onLeave?.()
        const one = editor.current
        if (!one || one.isDestroyed || !onSave) return
        const text = plainOf(one, line).trim()
        if (text !== kept.current.trim()) (sent.current = text, save(text))
      }}>
      <HaligtreeEditor
        // A field, not a page (lib/editor-kinds.ts): no numbers, no word count, no page furniture at its foot.
        kind={journal ? "journalPlain" : "plain"}
        // `@` in a field finds what `@` in a note finds: the book's notes, people and works. With no finder it found
        // nothing of the book at all, only loose files (the owner, 13 Dec: "@andrew" in the Week's People field never
        // offered Andrew Ng). A link in a field opens as one in a note does.
        findNotes={findCaptures}
        findHeadings={findHeadings}
        onOpenNote={(link, heading) => follow(link, (type, id) => window.api.openInHome(type, id), heading)}
        slash={false}
        vimStart={vimStart}
        plain
        shape={line ? "line" : "document"}
        math={false}
        marks={[]}
        toolbar={false}
        autofocus={autoFocus ? "end" : false}
        defaultContent={plainDoc(value, line)}
        placeholder={placeholder}
        smoothScroll={false}
        style={{ "--mf-padding": "0" } as React.CSSProperties}
        onKeyDown={(event) => {
          const one = editor.current
          // Escape is Vim's while it means something to it: out of insert or visual mode, or a half-typed command away.
          const vim = one ? vimPluginKey.getState(one.state) : null
          const half = !!vim?.enabled && !!(vim.operator || vim.count || vim.pendingFind || vim.pendingG || vim.pendingZ || vim.pendingReplace || vim.pendingTextObject)
          if (event.key === "Escape" && (half || (vim?.enabled && vim.mode !== "normal"))) return false
          // A one-line field has no second line to break onto: ⇧↵ and ⌘↵ made one on screen that was kept as a space.
          if (line && event.key === "Enter" && (event.shiftKey || event.metaKey || event.ctrlKey)) {
            keyed.current?.(event)
            return true
          }
          keyed.current?.(event)
          // ↵ ends a line, unless the caller took it: one that asked only for Esc (a note's title) left ↵ doing nothing.
          // Over a note's words it goes on into them: only left, the words typed next were read as the page's keys, and
          // “Typed on the right.” after a title opened Questions (24 Dec).
          if (line && event.key === "Enter" && !event.defaultPrevented && !half) {
            const words = under.current?.()
            if (words && !words.isDestroyed && words.isEditable && words.view.dom.checkVisibility()) {
              // The caret first, then the keys at once: TipTap's own focus waits for the next frame, and the letter typed
              // straight after ↵ went on the title's end.
              words.commands.focus("start")
              words.view.focus()
              if (vim?.enabled && vim.mode === "insert") words.commands.enterInsertMode()
            } else one?.commands.blur()
            return true
          }
          return event.defaultPrevented
        }}
        onGone={(gone) => void (editor.current === gone && (editor.current = null))}
        onReady={(one) => {
          editor.current = one
          // Words that came while the editor was being made (a page's own, read a moment after it opened) are laid in now:
          // there was no editor to lay them in when they came, and a person's line from Wikipedia stood there as an empty
          // field, its words kept but never shown (the owner, 16 Dec: "what happend to the wikipedia auto details fetch").
          if (plainOf(one, line) !== kept.current) one.commands.setContent(plainDoc(kept.current, line), { emitUpdate: false })
          told.current = kept.current
          made.current?.(one)
          one.on("update", () => {
            typed.current = plainOf(one, line)
            // Only words that differ from the ones last handed out (or laid in) are a change: a step that leaves them as
            // they were (the editor settling as it is made) handed back "", and Close the week's “What went well” lost the
            // week's summary to it. Read against the caller's words instead, a margin note undone back to empty never
            // said so, and kept the words ⌘Z had taken out.
            if (typed.current === told.current) return
            told.current = typed.current
            changed.current?.(typed.current)
          })
          // Come back to empty (a thought kept, or put away with Escape), it is ready to type again, as it opened: in
          // normal mode, the first letters were taken as commands and only the end of the words was written.
          one.on("focus", () => {
            const vim = vimPluginKey.getState(one.state)
            if (vim?.enabled && vim.mode === "normal" && !plainOf(one, line)) one.commands.enterInsertMode()
          })
        }}
      />
    </div>
  )
}
