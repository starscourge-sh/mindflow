import { memo, useEffect, useLayoutEffect, useRef, useState } from "react"
import { useEditorDom } from '@/lib/editor-dom'
import { isKey } from "@/lib/keys"
import { useBeforePaint } from '@/lib/before-paint'
import type { Editor } from "@tiptap/react"

import { OPEN, headingsOf, land, type Heading } from "@/components/toc/headings"
import { cue } from "@/lib/cues"
import { glideIntoView } from "@/lib/glide-into-view"
import { Tree, treeOf } from "@/components/haligtree/branches"
import { TocRail, useRailOn, useRailStays } from "@/components/toc/toc-rail"
import { scrollerOf } from "@/lib/note-place"
import { afterLayout } from "@/lib/after-layout"
import { WORDS_A_MINUTE, railFoot, railRoom, standing, type Wide } from "@/components/toc/rail-first"
import { railHead } from "@/components/toc/rail-head"

type Outline = { headings: { level: number; text: string }[]; active: number }

function outlineOf(editor: Editor): Outline {
  const found = headingsOf(editor)
  const caret = editor.state.selection.from
  return {
    headings: found.map(({ level, text }) => ({ level, text })),
    // Which heading the caret sits under: the last one at or before it.
    active: found.findLastIndex((h) => h.pos <= caret),
  }
}

/**
 * Where you are reading in a note, for the rail: the last heading whose top has passed a line a little under the top
 * of the scrolling box, and how many minutes of words are left from the top of the view down. Read on scroll, a frame
 * at a time; the words left at most four times a second (a long note's text read on every frame cost a scroll).
 */
function useReading(editor: Editor | null, scroller: HTMLElement | null, on: boolean, chosen: React.RefObject<number | null>, from: { at: number; minutes: number }): { at: number; minutes: number } {
  const [reading, setReading] = useState(from)
  useEffect(() => {
    // The box the note scrolls in, found once by the rail after the note is laid out (`TableOfContents`).
    if (!on || !editor || !scroller) return
    let frame = 0
    let wordsAt = 0
    let minutes = 0
    const read = (): void => {
      frame = 0
      const view = scroller.getBoundingClientRect()
      // The reading line: near the top, sliding down to the bottom over the note's last screen, so headings near the
      // end, which never reach the top, light one by one as you near it, never all at once at the end (the owner,
      // 9 Dec: "when it gets to the local bottom, continuing to scroll is jerky").
      const base = Math.min(120, view.height * 0.25)
      const left = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight
      const near = Math.min(1, Math.max(0, 1 - left / Math.max(1, scroller.clientHeight)))
      const line = view.top + base + (view.height - 24 - base) * near
      const found = headingsOf(editor)
      let at = -1
      for (let n = 0; n < found.length; n++) {
        const el = editor.view.nodeDOM(found[n].pos) as HTMLElement | null
        if (el?.getBoundingClientRect && el.getBoundingClientRect().top <= line) at = n
        else if (el?.getBoundingClientRect) break
      }
      // Gone to by a click: lit until the next scroll by hand, as a heading near the end never reaches the line.
      if (chosen.current !== null) at = chosen.current
      if (Date.now() - wordsAt > 250) {
        wordsAt = Date.now()
        const left = editor.view.dom.getBoundingClientRect().left + 24
        const from = editor.view.posAtCoords({ left, top: Math.max(view.top + 4, editor.view.dom.getBoundingClientRect().top + 4) })?.pos ?? 0
        const words = editor.state.doc.textBetween(Math.min(from, editor.state.doc.content.size), editor.state.doc.content.size, " ").split(/\s+/).filter(Boolean).length
        minutes = Math.ceil(words / WORDS_A_MINUTE)
      }
      setReading((was) => (was.at === at && was.minutes === minutes ? was : { at, minutes }))
    }
    const soon = (): void => void (frame ||= requestAnimationFrame(read))
    const byHand = (): void => void ((chosen.current = null), soon())
    scroller.addEventListener("scroll", soon, { passive: true })
    scroller.addEventListener("wheel", byHand, { passive: true })
    scroller.addEventListener("keydown", byHand)
    editor.on("update", soon)
    soon()
    return () => {
      cancelAnimationFrame(frame)
      scroller.removeEventListener("scroll", soon)
      scroller.removeEventListener("wheel", byHand)
      scroller.removeEventListener("keydown", byHand)
      editor.off("update", soon)
    }
  }, [editor, scroller, on])
  return reading
}

const same = (a: Outline, b: Outline): boolean =>
  a.active === b.active && a.headings.length === b.headings.length && a.headings.every((one, i) => one.level === b.headings[i].level && one.text === b.headings[i].text)

/**
 * The document outline, parked against the right edge.
 *
 * Collapsed it is one rule per heading, indented by level - enough to read the
 * shape of a document at a glance without taking any width from it. Hovering
 * swaps in the titles. ⇧⌘O opens it for the keys: arrows (or j and k) to move,
 * Return to go, Escape to come back. With `shown` off it is out of sight until
 * that key asks for it.
 */
export function TableOfContents({ editor, shown = true, documentId }: { editor: Editor | null; shown?: boolean; /** The note's own, to take over the rail its first screen drew (first-screen.tsx). */ documentId?: string | number | null }): React.JSX.Element | null {
  const activeRef = useRef<HTMLButtonElement>(null)
  const navRef = useRef<HTMLElement>(null)
  // The row the keys are on while the outline has them; null when it does not.
  const [keyed, setKeyed] = useState<number | null>(null)
  const wantsFocus = useRef(false)
  const goRef = useRef<(index: number) => void>(() => {})
  // Words and levels only, and which heading the caret is under: typing moves
  // every heading after it, and redrawing thousands of rows for that was most
  // of what a key cost in a long note. Where each one is, is read on the way
  // there. In a long note the words catch up once the typing pauses: any redraw
  // while typing there costs a pass over the whole page.
  // Drawn with the note in its first frame, not a beat after it, and starting from the rail its first screen drew.
  const [first] = useState(() => standing(documentId))
  const [state, setState] = useState<Outline | null>(() => (editor && !editor.isDestroyed ? outlineOf(editor) : null))
  useEffect(() => {
    if (!editor) return setState(null)
    // A long note's outline is read once the window is free, never on each change: one read waits for the next free
    // moment and every change until then rides on it. It was a 400 ms wait put off again by each change, so a run of
    // changes (a long note pasted in, and what the editor does to it after) held the contents back for seconds.
    let idle = 0
    const update = (): void => setState((now) => {
      if (editor.isDestroyed) return now
      const next = outlineOf(editor)
      return now && same(now, next) ? now : next
    })
    const changed = ({ transaction }: { transaction: { docChanged: boolean; selectionSet: boolean } }): void => {
      if (transaction.docChanged && editor.state.doc.content.size > 20000) idle ||= requestIdleCallback(() => ((idle = 0), update()))
      else if (transaction.docChanged || transaction.selectionSet) update()
    }
    update()
    editor.on("transaction", changed)
    return () => {
      cancelIdleCallback(idle)
      editor.off("transaction", changed)
    }
  }, [editor])

  const headings = state?.headings ?? []
  // The rail follows your reading as you scroll; the lines follow the caret.
  const rail = useRailOn()
  const stays = useRailStays()
  const dom = useEditorDom(editor)
  // The box the note scrolls in, whose place the rail shows. Found once the words are in it: the editor's words are
  // put in their box in that box's own layout effect, after this one is drawn, so read in a render they had no box yet.
  const [scroller, setScroller] = useState<HTMLElement | null>(null)
  // Looked for after the note is next laid out (lib/after-layout.ts), when asking costs nothing: asked in the effect, as
  // a note opened, it asked the style of every box above the words while the page was still being built, and the
  // window worked its whole layout out there and then (39 ms in a note opened from a drop, 19 Dec trace).
  useEffect(() => (setScroller(null), dom ? afterLayout(dom, () => setScroller(scrollerOf(dom))) : undefined), [dom])
  const chosen = useRef<number | null>(null)
  // Where the rail stands open beside the note, when there is room for it; null folds it to the line at the edge.
  const [wide, setWide] = useState<Wide | null>(first?.wide ?? null)
  // Seen only once it stands where it belongs and its line is drawn, then faded in: placed and drawn a frame or two
  // after the note, it flashed in at one place and jumped to another (the owner, 9 Dec: "dissolve in instead of
  // glitching in every time the app loads").
  const [settled, setSettled] = useState(!!first)
  const open = rail && !!wide
  const reading = useReading(editor, scroller, rail && shown, chosen, first ?? { at: -1, minutes: 0 })
  const active = rail ? reading.at : state?.active ?? -1
  const lit = keyed ?? active

  // ⇧⌘O in this editor: the outline takes the keys, on the heading you are under.
  useEffect(() => {
    if (!dom || !editor) return
    const open = (): void => {
      if (!headingsOf(editor).length) return
      cue("outline")
      setKeyed(Math.max(0, headingsOf(editor).findLastIndex((h) => h.pos <= editor.state.selection.from)))
      wantsFocus.current = true
      // Already drawn (shown, or opened twice): it can take the keys now.
      navRef.current?.focus()
    }
    dom.addEventListener(OPEN, open)
    return () => dom.removeEventListener(OPEN, open)
  }, [dom, editor])

  // Focus once the outline is actually drawn. With it hidden there is nothing
  // to focus until this render, and a next-frame focus could still miss it.
  useEffect(() => {
    if (keyed === null || !wantsFocus.current || !navRef.current) return
    wantsFocus.current = false
    navRef.current.focus()
  }, [keyed])

  // A long outline scrolls, so the entry the caret is under has to be brought
  // to it. Keyed on `lit` alone: scrolling on hover would move the rows out
  // from under the pointer.
  useEffect(() => {
    // Following your reading it glides, as the PDF rail does; moved by the keys it is there at once.
    glideIntoView(activeRef.current, { jump: keyed !== null })
  }, [lit])

  // Room for it: wherever the note's words would run under the strip (a
  // narrow pane, a wide block, a long outline), the note's right padding grows
  // just enough to clear it, and goes back once it is not needed. Measured
  // with the strip at rest, never while it is open over the words.
  const drawn = !!editor && headings.length >= 2 && shown
  // Measured first by the observer itself, once the frame is laid out, and drawn before it is painted (useBeforePaint):
  // measured here, in the middle of drawing a note, it laid the whole window out an extra time; drawn in React's own
  // time, the rail stood a frame where it had been and then stepped.
  // The words' own box too, not only the box round them: a note whose words widen a moment after it lands (its column
  // set by the page's look) kept the rail where the words had ended, and it stood open over them (the owner, 16 Dec).
  // And the pane the rail is placed in: with a list folded away beside it the words only slide, no wider or narrower.
  useBeforePaint(() => (drawn && navRef.current && dom ? [dom.parentElement ?? dom, dom, navRef.current.offsetParent] : []), () => {
    const nav = navRef.current
    if (!nav || !dom || (nav.matches(":hover, [data-open]") && !nav.hasAttribute("data-wide"))) return
    const next = railRoom(nav, dom, rail, stays)
    setWide((was) => (was?.left === next?.left && was?.width === next?.width ? was : next))
  }, [drawn, dom, headings.length, rail, stays])
  // Standing open beside the words, it is see-through; should it ever stand over them (a note whose words widen later than
  // any measure saw), it wears the hover card's solid paper and edge, so the two never print over each other (the
  // owner, 16 Dec: "should we give the toc a frosted bg in these cases", a solid one, as blur fails in the window).
  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav || !dom) return
    const check = (): void => {
      const words = dom.getBoundingClientRect().right - parseFloat(getComputedStyle(dom).paddingRight)
      nav.toggleAttribute("data-over", !!wide && nav.getBoundingClientRect().left < words - 1)
    }
    check()
    const watch = new ResizeObserver(check)
    watch.observe(dom)
    return () => watch.disconnect()
  }, [wide, dom])
  useEffect(() => {
    const page = dom
    if (!drawn || !navRef.current || !page) return
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => setSettled(true))))
    return () => {
      cancelAnimationFrame(frame)
      page.style.paddingRight = ""
    }
  }, [drawn, dom, headings.length, rail, stays])

  if (!editor || headings.length < (keyed === null ? 2 : 1)) return null
  if (!shown && keyed === null) return null

  const go = (index: number): void => {
    setKeyed(null)
    chosen.current = index
    const heading: Heading | undefined = headingsOf(editor)[index]
    if (heading) land(editor, heading)
  }

  goRef.current = go

  const leave = (): void => {
    setKeyed(null)
    cue("outline-close")
    editor.commands.focus()
  }

  return (
    // In a narrow pane, where the whole note scrolls, it keeps the rail half way down the pane (main.css .mf-rail-hold).
    <div className="mf-rail-hold">
    <nav
      ref={navRef}
      className={rail ? "tiptap-toc mf-rail" : "tiptap-toc"}
      data-wide={open ? "" : undefined}
      data-settled={settled ? "" : undefined}
      style={open ? { left: wide!.left, right: "auto", maxWidth: wide!.width } : undefined}
      data-open={keyed === null ? undefined : "true"}
      // Chromium gives a scroll container its own tab stop when none of its
      // children are focusable - which is exactly what putting tabIndex -1 on
      // every entry created. Without this the whole panel takes the focus ring.
      tabIndex={-1}
      aria-label="Document outline"
      aria-activedescendant={keyed === null ? undefined : `toc-${keyed}`}
      onBlur={() => keyed !== null && setKeyed(null)}
      onKeyDown={(event) => {
        if (keyed === null) return
        const down = event.key === "ArrowDown" || isKey(event, "J")
        const up = event.key === "ArrowUp" || isKey(event, "K")
        if (down || up) {
          event.preventDefault()
          const next = Math.min(headings.length - 1, Math.max(0, keyed + (down ? 1 : -1)))
          if (next !== keyed) cue("outline-step", next)
          setKeyed(next)
        } else if (event.key === "Enter") {
          event.preventDefault()
          go(keyed)
        } else if (event.key === "Escape") {
          // Spent here, so it does not go on to hide the window.
          event.preventDefault()
          event.stopPropagation()
          leave()
        }
      }}
    >
      <div className="tiptap-toc-list mf-more">
      {rail ? (
        <TocRail entries={headings} active={active} keyed={keyed} activeRef={activeRef} onGo={(index) => goRef.current(index)} rowId={(index) => `toc-${index}`} spread={open} scroller={scroller}
          head={railHead(reading.minutes)}
          foot={railFoot(active >= 0 ? headings[active]?.text : undefined)} />
      ) : (
      /* Open, each level hangs off a thin trunk as the sidebar's trees do, the way down to the heading you are under lit. */
      <Tree
        nodes={treeOf(headings, (heading) => heading.level)}
        here={active}
        className="tiptap-toc-level"
        row={({ at: index, item: heading }) => (
          <Entry
            key={index}
            index={index}
            level={heading.level}
            text={heading.text}
            active={index === active}
            keyed={index === keyed}
            lit={index === lit ? activeRef : undefined}
            onGo={goRef}
          />
        )}
      />
      )}
      </div>
    </nav>
    </div>
  )
}

/** One heading in the outline: redrawn only when its own words or highlight change. */
const Entry = memo(function Entry({ index, level, text, active, keyed, lit, onGo }: {
  index: number
  level: number
  text: string
  active: boolean
  keyed: boolean
  lit: React.RefObject<HTMLButtonElement | null> | undefined
  onGo: React.RefObject<(index: number) => void>
}): React.JSX.Element {
  return (
    <button
      id={`toc-${index}`}
      type="button"
      ref={lit}
      // Pointer-only: the panel expands on hover, so a focused entry would
      // be an invisible tab stop - and there is one per heading. The keys
      // move a highlight instead, with the panel itself holding the focus.
      tabIndex={-1}
      className="tiptap-toc-item"
      data-level={Math.min(level, 3)}
      data-active={active ? "true" : undefined}
      data-keyed={keyed ? "true" : undefined}
      title={text}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onGo.current(index)}
    >
      <span className="tiptap-toc-rule" />
      <span className="tiptap-toc-text">{text}</span>
    </button>
  )
})
