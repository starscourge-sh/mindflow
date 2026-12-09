import { useCallback, useEffect, useRef, useState } from "react"
import { useEditorState, type Editor } from "@tiptap/react"

import { cue } from "@/lib/cues"
import { scrollerOf, sentElsewhere } from "@/lib/note-place"
import { Roll } from "@/lib/roll"
import { ChevronDown, ChevronRight, ChevronUp, X } from "@/components/ui/icons"
import { useClearOfFootHole } from "@/components/haligtree/blur-edge"

/**
 * A small find bar: term, match count, prev/next, close, and replace folded
 * away under the arrow on its left.
 *
 * The searching is all `@tiptap/extension-find-and-replace` - this is only the
 * input. Regex and the match options are deliberately left out. A replace is
 * an ordinary edit, so ⌘Z takes it back.
 */
interface SearchBarProps {
  editor: Editor | null
  open: boolean
  onOpen: () => void
  onClose: () => void
}

export function SearchBar({ editor, open, onOpen, onClose }: SearchBarProps): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)
  const replaceRef = useRef<HTMLInputElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const [replacing, setReplacing] = useState(false)
  // Open at the note's foot, it stays sharp over the pane's soft foot, as Tasks' bar does (the owner, 8 Dec).
  useClearOfFootHole(barRef, open)

  const counts = useEditorState({
    editor,
    selector: ({ editor: instance }) => ({
      total: instance?.storage.findAndReplace?.results.length ?? 0,
      index: instance?.storage.findAndReplace?.currentIndex ?? null,
    }),
  })

  /**
   * Stepping moves the editor selection onto the match, but a caret is only
   * drawn in the focused element - so leaving has to hand focus back, or you
   * end up where you started rather than on the match you stopped at.
   *
   * Escape and the close button do the same thing: the bar shuts and its
   * highlights go with it, so nothing is left lit with no bar to explain it.
   */
  const leave = useCallback(
    (clearTerm: boolean) => {
      onClose()
      cue("find-close")
      if (clearTerm) {
        editor?.commands.clearSearch()
        // The bar stays mounted while shut, so its boxes would still show the
        // old words the next time it opens.
        if (inputRef.current) inputRef.current.value = ""
        if (replaceRef.current) replaceRef.current.value = ""
        editor?.commands.setReplaceTerm("")
      }
      editor?.commands.focus()
    },
    [editor, onClose]
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      // Take over find-in-page, which is meaningless in an app window. ⌥⌘F
      // opens it with replace showing.
      // ⌃F already taken by the note (Vim's normal mode pages down with it) is not find too.
      if (event.ctrlKey && event.defaultPrevented) return
      // ⌃⌘F is the Mac's own full screen, so with both held it is left to the menu.
      if (event.metaKey !== event.ctrlKey && event.code === "KeyF" && !event.shiftKey) {
        // One page can hold several editors, each with a find bar. The one
        // you are typing in answers; with the caret in none, the first does.
        const mine = barRef.current?.closest(".haligtree-editor-wrapper")
        const focused = document.activeElement?.closest(".haligtree-editor-wrapper[data-search]")
        // Split, the pane in front's note before any other.
        if ((focused ?? document.querySelector("[data-pane-front] .haligtree-editor-wrapper[data-search]") ?? document.querySelector(".haligtree-editor-wrapper[data-search]")) !== mine) return
        event.preventDefault()
        if (event.altKey && editor?.isEditable) setReplacing(true)
        if (open) inputRef.current?.select()
        else onOpen()
        return
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [onOpen, open, leave])

  // Escape closes the bar before anything else hears it. Listening late, in
  // the bubble, lost the race to a host that hides its window on Escape. A
  // menu open in the note keeps its Escape, and so does another editor.
  useEffect(() => {
    if (!open) return
    const onEscape = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return
      const mine = barRef.current?.closest(".haligtree-editor-wrapper") ?? barRef.current
      const target = event.target as Node | null
      if (target && target !== document.body && !mine?.contains(target)) return
      if (document.querySelector("[role=menu], [role=listbox], .tiptap-suggestion-popup")) return
      event.preventDefault()
      event.stopPropagation()
      leave(true)
    }
    window.addEventListener("keydown", onEscape, true)
    return () => window.removeEventListener("keydown", onEscape, true)
  }, [open, leave])

  // Runs after the mount below, which is why it can select rather than focus.
  // Opening is the bar's sound; vim's `/` opens it too and is heard the same.
  useEffect(() => {
    if (!open) return
    cue("find")
    inputRef.current?.select()
  }, [open])

  // The extension searches 250 ms after the last key, and its own steps and replaces take a term still waiting at
  // once; only the count read here is the old one until then. So ↵ or ⌥↵ straight after typing goes through, and a
  // miss is told from what the step found (U2, 15 Nov: "Replace all" pressed just after typing did nothing).
  const waiting = (): boolean => (inputRef.current?.value ?? "") !== (editor?.storage.findAndReplace?.searchTerm ?? "")
  const none = (): boolean => !waiting() && !editor?.storage.findAndReplace?.results.length

  const step = (back: boolean): void => {
    if (!editor || none()) return cue("find-miss")
    // A match gone to is a place asked for: the note's kept place gives way to it (the rule is in lib/note-place.ts).
    sentElsewhere(editor)
    const box = scrollerOf(editor.view.dom)
    const was = box?.scrollTop
    if (back) editor.commands.goToPreviousResult()
    else editor.commands.goToNextResult()
    if (!editor.storage.findAndReplace.results.length) return cue("find-miss")
    cue("find-step", editor.storage.findAndReplace.currentIndex ?? 0)

    // The extension scrolls the selection into view, but the very first step
    // after typing runs before its highlights are in the DOM and the scroll is
    // skipped. Centring the match ourselves is both reliable and nicer to read.
    // At once when it is drawn already, and in one step when it is far off: a
    // frame later a long note, which draws only the blocks near its screen, had
    // gone back to where the screen still was, and there was no match to go to.
    const centre = (): boolean => {
      const match = editor.view.dom.querySelector(".find-and-replace-result-current")
      if (!match?.getClientRects().length) return false
      // Far: more than a couple of screens off, or the screen already put there by a long note as the step was taken.
      const far = (!!box && box.scrollTop !== was) || Math.abs(match.getBoundingClientRect().top - window.innerHeight / 2) > window.innerHeight * 2
      match.scrollIntoView({ block: "center", behavior: far ? "instant" : "auto" })
      return true
    }
    if (!centre()) requestAnimationFrame(centre)
  }

  // A locked or read-only note can be searched but not changed. Read at
  // render, since a lock is not a transaction; the hook only redraws on one.
  useEditorState({ editor, selector: ({ editor: instance }) => instance?.isEditable ?? false })
  const editable = !!editor?.isEditable

  // Whether the last thing done here was a replace, so ⌘Z takes it back in the
  // note rather than in the field the focus stayed in. Typing ends that.
  const replaced = useRef(false)

  const replace = (all: boolean): void => {
    if (!editor?.isEditable || none()) return cue("find-miss")
    // The extension replaces the current match; with none chosen yet, the
    // first is the one you would expect.
    if (waiting() || editor.storage.findAndReplace.currentIndex === null) editor.commands.goToNextResult()
    if (!editor.storage.findAndReplace.results.length) return cue("find-miss")
    if (all) editor.commands.replaceAll()
    else editor.commands.replace()
    replaced.current = true
    cue(all ? "replace-all" : "replace")
  }

  return (
    <div
      ref={barRef}
      className="tiptap-find-bar relative"
      // Kept in the page while closed so the row above can animate it shut as
      // well as open. `inert` takes it out of the tab order and off the
      // pointer while it is collapsed to nothing.
      inert={!open}
      aria-hidden={!open}
      onKeyDown={(event) => {
        if (!replaced.current || !editor || !event.metaKey || event.key.toLowerCase() !== "z") return
        event.preventDefault()
        if (event.shiftKey) editor.commands.redo()
        else editor.commands.undo()
      }}
    >
      <div className="tiptap-find-bar-row">
        <button
          type="button"
          hidden={!editable}
          onClick={() => {
            setReplacing((was) => !was)
            requestAnimationFrame(() => replaceRef.current?.focus())
          }}
          aria-label={replacing ? "Hide replace" : "Replace"}
          aria-expanded={replacing}
          title="Replace  ⌥⌘F"
        >
          {replacing ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </button>
        <input
          ref={inputRef}
          type="text"
          placeholder="Find"
          aria-label="Find in note"
          // The bar unmounts when closed, so this re-seeds from the live search
          // each time it opens - otherwise it reopens blank over a running search.
          defaultValue={editor?.storage.findAndReplace?.searchTerm ?? ""}
          onChange={(event) => {
            replaced.current = false
            editor?.commands.setSearchTerm(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return
            event.preventDefault()
            step(event.shiftKey)
          }}
        />
        <span className="tiptap-find-bar-count">
          <Roll text={counts?.total ? (counts.index ?? 0) + 1 : 0} />/<Roll text={counts?.total ?? 0} />
        </span>
        <button type="button" onClick={() => step(true)} aria-label="Previous match" title="Previous  ⇧↵">
          <ChevronUp className="size-3.5" />
        </button>
        <button type="button" onClick={() => step(false)} aria-label="Next match" title="Next  ↵">
          <ChevronDown className="size-3.5" />
        </button>
        <button type="button" onClick={() => leave(true)} aria-label="Close find" title="Close  Esc">
          <X className="size-3.5" />
        </button>
      </div>
      {replacing && editable && (
        <div className="tiptap-find-bar-row">
          <input
            ref={replaceRef}
            type="text"
            placeholder="Replace with"
            defaultValue={editor?.storage.findAndReplace?.replaceTerm ?? ""}
            onChange={(event) => {
              replaced.current = false
              editor?.commands.setReplaceTerm(event.target.value)
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return
              event.preventDefault()
              // ⌥↵ replaces every match. Not ⌘↵, which the box keeps for saving.
              replace(event.altKey)
            }}
          />
          <button type="button" onClick={() => replace(false)} title="Replace this one  ↵">
            Replace
          </button>
          <button type="button" onClick={() => replace(true)} title="Replace every match  ⌥↵">
            All
          </button>
        </div>
      )}
    </div>
  )
}
