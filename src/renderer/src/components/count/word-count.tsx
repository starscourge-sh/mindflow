import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useEditorDom } from '@/lib/editor-dom'
import type { Editor } from "@tiptap/react"
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"
import type { Node as PMNode } from "@tiptap/pm/model"
import { num } from '../../../../main/dates'
import { useFormatBarShown } from '@/components/selection/selection-menu'
import { shown, sizeOf, sizeShown, wordsIn, type Size } from '@/lib/note-size'
import { vimPluginKey } from '@/extensions/vim-mode'
import { fieldIn, onFieldChange } from '@/extensions/words-field'
import { clearOfFoot } from '@/components/haligtree/blur-edge'

/**
 * The whole note's size (lib/note-size.ts: lines, words, characters and the rest), counted again on each change from
 * the blocks it touched alone, so a key typed in the longest note costs its one line and the count is never late.
 * A plain caret move counts nothing. Shared with the note's bar, the focus session's footer and a word aim.
 */
export function useCounts(editor: Editor | null): Size | null {
  // Listened for rather than drawn from: a redraw on every key in a long note made React measure the caret through
  // the whole page. Only the few small things that show a count draw again, and only when it changed.
  const [counts, setCounts] = useState<{ of: Editor | null; size: Size | null }>({ of: null, size: null })
  // An editor not counted yet (the note's own as it arrives, or the next note's in its place) is counted in this
  // same draw, so its size comes with it: never a frame of the note before's count, nor of none.
  let now = counts
  if (now.of !== editor) setCounts((now = { of: editor, size: editor && !editor.isDestroyed ? sizeShown(editor.state.doc, sizeOf(editor.state.doc)) : null }))
  useEffect(() => {
    if (!editor) return
    const count = (before?: Transaction["before"]): void => {
      if (editor.isDestroyed) return
      const size = sizeShown(editor.state.doc, sizeOf(editor.state.doc, before))
      setCounts((now) => (now.of === editor && now.size === size ? now : { of: editor, size }))
    }
    const transaction = ({ transaction }: { transaction: Transaction }): void => {
      if (transaction.docChanged) count(transaction.before)
    }
    count()
    editor.on("transaction", transaction)
    return () => void editor.off("transaction", transaction)
  }, [editor])
  return now.size
}

/**
 * Words and characters in the selection, null with none: counted as the selection changes, from the selection alone.
 * "whole" for the whole note picked (⌘A): its count is the note's own, not read again from every word of a long note.
 */
function useSelectionCounts(editor: Editor | null): { words: number; characters: number } | "whole" | null {
  const [counts, setCounts] = useState<{ words: number; characters: number } | "whole" | null>(null)
  useEffect(() => {
    if (!editor) return
    const count = (): void => {
      const { from, to, ranges, empty } = editor.state.selection
      // Only while the note has the keys: a selection left behind as you go elsewhere says nothing.
      if (empty || !editor.isFocused) return setCounts(null)
      const { doc } = editor.state
      if (from <= 1 && to >= doc.content.size - 1) return setCounts("whole")
      // Counted as the note's own count counts them (lib/note-size.ts), over every range picked: a table's picked
      // cells are one range each, and the first alone counted a row of them as one cell.
      const words = ranges.reduce((sum, { $from, $to }) => sum + wordsIn(doc.textBetween($from.pos, $to.pos, " ", (node) => ` ${shown(node)} `)), 0)
      const characters = ranges.reduce((sum, { $from, $to }) => sum + doc.textBetween($from.pos, $to.pos, undefined, shown).length, 0)
      setCounts((now) => (!words ? null : now !== "whole" && now?.words === words && now.characters === characters ? now : { words, characters }))
    }
    const transaction = ({ transaction }: { transaction: { docChanged: boolean; selectionSet: boolean } }): void => {
      if (transaction.selectionSet || transaction.docChanged) count()
    }
    const gone = (): void => setCounts(null)
    editor.on("transaction", transaction)
    editor.on("focus", count)
    editor.on("blur", gone)
    return () => void (editor.off("transaction", transaction), editor.off("focus", count), editor.off("blur", gone))
  }, [editor])
  return counts
}

/** The box: its window is the one opened with nothing named in its address. */
const BOX = !/[?&](?:view|note|drawing)=/.test(window.location.search)
/** The pill's place in a note: right after its last block (WordCount). */
const slotKey = new PluginKey<DecorationSet>("countSlot")
/** A short note needs no count: it shows from this many words, in the box and on a page. */
const BOX_FROM = 40

/**
 * Words and characters for the whole document, under its last line: where nothing else says how long it is (quick
 * capture, a task's notes). A note whose bar says its size (note-size.tsx) shows only the count of words picked.
 */
export function WordCount({ editor, whole = true }: { editor: Editor | null; /** The whole note's count; false where the note's bar says its size. */ whole?: boolean }) {
  const counts = useCounts(editor)
  // Words picked: their own count, in the count's place, shown while they are picked (the tracker: "shows how many
  // words/characters under a selection"). Over words, on its pill, so it reads.
  const chosen = useSelectionCounts(editor)
  const picked = chosen === "whole" ? counts : chosen
  const barShown = useFormatBarShown()
  // Not in quick capture: its one line keeps its own end clear (main.css, [data-pill]).
  const { word: mode, on: vimOn } = useVimWord(BOX ? null : editor)
  // Nothing to count says nothing: an empty box stays empty. A short note needs no count under it either, in the box
  // or on a page: the count turns up once it is long.
  const counted = whole && !!counts && counts.words >= BOX_FROM
  // With Vim on, its mode is said here too, short note or long (the caret says it as well: a block in Normal).
  const shows = counted || !!mode
  // The room under the last line (haligtree-editor.scss) is kept for as long as the pill could show, never only while
  // it does: Vim's word shows only while the note has the keys, and its room taken then and given back on leaving
  // moved a short note's footer 40px up and down with each click in and out (the owner, 9 Dec). Words picked, the
  // pill steps aside for the picked count and the room stays too.
  const room = counted || vimOn

  // Shown only where nothing is under it: past the last line, which is the
  // end of a long note scrolled down, or anywhere in a short one. Over words
  // or a picture it steps aside.
  const pill = useRef<HTMLSpanElement>(null)
  // The pill the pane's foot was last told of: a pill put away (words picked) or drawn anew is taken back out of it.
  const told = useRef<HTMLSpanElement | null>(null)
  const [clear, setClear] = useState(false)
  // One ref for its life: a new one each render was called with null and the pill again on every render, and the
  // null took the pill back out of the foot's hole each time it was shown (its showing is a render).
  const hold = useCallback((node: HTMLSpanElement | null) => {
    pill.current = node
    if (!node && told.current) (clearOfFoot(told.current, false), (told.current = null))
  }, [])
  const dom = useEditorDom(editor)
  // Where it stands outside the box: in the note itself, a place drawn right after its last block (a widget, as the
  // offer's is: offer-slot.ts), so before the room kept for writing under a short note and before what comes after the
  // words (the Related footer). Stuck to the foot of what shows of the note, never lower than its words' end (the
  // owner, 12 Dec: "the 'nornal chip' should float at the end of the note not at the end of the footer"). Placed after
  // the note's box, a short note's pill stood under that room, 240px below its words. Sticky, so it rides with the
  // scroll itself, never a frame behind it. Holds only the room it stands off the foot by (below says why).
  const holder = useMemo(() => (BOX ? null : document.createElement("div")), [])
  useLayoutEffect(() => {
    // Kept while the pill could show, not only while it does (as the room is), so it is placed once, not at each
    // click in and out.
    if (!holder || !editor || editor.isDestroyed || !room) return
    // Each placing a wrapper of its own, the one holder moved into it (offer-slot.ts says why). The wrapper sticks: its
    // box is the note's, so it can ride all the way down a long one.
    const wrap = (): HTMLElement => {
      const stick = document.createElement("div")
      stick.dataset.countHolder = ""
      stick.contentEditable = "false"
      // The note's own type is not the pill's: it stays in the app's. Sticky in its style: every block of the note is made
      // relative (paragraph-node.scss), which outranks a class.
      stick.className = "pointer-events-none z-[6] h-0 font-sans select-none"
      stick.style.position = "sticky"
      // Its room below (next) stays its own, never folded into the last block's margin.
      stick.style.display = "flow-root"
      // The pill hangs 6px under it, and stands 8px off the foot (and over a docked bar, blur-edge.tsx).
      stick.style.bottom = "calc(2.125rem + var(--mf-dock-h, 0px))"
      // As much room under it as it stands off the foot. The browser holds a stuck thing inside the scroller's padding
      // (the bar's and New's room), so with less, scrolled to the note's end the pill was lifted back onto the last
      // line: “Normal” over the foot of “the water” as it was written (12 Dec, the long run).
      stick.style.marginBottom = stick.style.bottom
      stick.append(holder)
      return stick
    }
    const place = (doc: PMNode): DecorationSet => DecorationSet.create(doc, [Decoration.widget(doc.content.size, wrap, { side: 2, key: "count-slot", ignoreSelection: true })])
    editor.registerPlugin(new Plugin<DecorationSet>({
      key: slotKey,
      state: { init: (_, state) => place(state.doc), apply: (tr, was) => (tr.docChanged ? place(tr.doc) : was) },
      props: { decorations: (state) => slotKey.getState(state) },
    }))
    return () => void (editor.isDestroyed || editor.unregisterPlugin(slotKey))
  }, [holder, editor, room])
  const modeNow = useRef(mode)
  modeNow.current = mode
  const again = useRef<() => void>(() => {})
  useEffect(() => {
    if (!dom || !shows) return
    let frame = 0
    // Shown, it stays sharp over the pane's soft foot, which leaves out where it stands (blur-edge.tsx clearOfFoot).
    const tell = (now: boolean): void => {
      setClear(now)
      const el = pill.current
      if (told.current && told.current !== el) clearOfFoot(told.current, false)
      told.current = el
      // With room round it: it shows only over bare page, and the page's settle as it opens moves it a few px.
      clearOfFoot(el, now, 8)
    }
    // Nothing of the page's under a box: no words, no picture, no control, no line number or contents rail.
    // What a pill may never lie on: a letter of the note (its text, never the empty rest of a paragraph's box or a
    // picture, which "Top" floats over as well), the caret, a control, or a line number's figures.
    const CONTROLS = 'button, a, input, textarea, [role="button"], [data-row], nav'
    // Drawn things a pointer passes through (the line numbers, the contents rail): asked by their boxes, not the point.
    const QUIET = '.mf-line, .mf-rail, nav'
    const letters = (top: number, bottom: number): DOMRect[] => {
      const found: DOMRect[] = []
      const range = document.createRange()
      for (const block of dom.children) {
        const box = block.getBoundingClientRect()
        if (box.bottom < top || box.top > bottom) continue
        const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          if (!node.textContent?.trim()) continue
          range.selectNodeContents(node)
          for (const line of range.getClientRects()) if (line.width && line.bottom > top && line.top < bottom) found.push(line)
        }
      }
      const caret = window.getSelection()
      if (caret?.rangeCount && dom.contains(caret.anchorNode)) {
        const r = caret.getRangeAt(0).getBoundingClientRect()
        if (r.height && r.bottom > top && r.top < bottom) found.push(new DOMRect(r.left - 1, r.top, Math.max(r.width, 2), r.height))
      }
      return found
    }
    const bareAt = (left: number, top: number, width: number, height: number): boolean =>
      [left + 2, left + width / 2, left + width - 2].every((x) => {
        const under = document.elementsFromPoint(x, top + height / 2).find((el) => el !== pill.current && !pill.current?.contains(el))
        return !under?.closest(CONTROLS)
      }) && !letters(top - 2, top + height + 2).some((r) => r.left < left + width + 4 && r.right > left - 4) &&
      ![...(scroller()?.querySelectorAll(QUIET) ?? [])].some((one) => {
        // A line number's row may run the column's width: its figures are what must stay clear.
        const range = document.createRange()
        range.selectNodeContents(one)
        const boxes = one.textContent?.trim() ? [...range.getClientRects()] : [one.getBoundingClientRect()]
        return boxes.some((r) => r.width > 0 && r.left < left + width + 4 && r.right > left - 4 && r.top < top + height + 2 && r.bottom > top - 2)
      })
    // A picture under a box (its two ends and middle): "Normal" stood on a painting at the foot of a note (13 Dec, the
    // long run). Bare of words, but not bare page.
    const onPicture = (left: number, top: number, width: number, height: number): boolean =>
      [...dom.querySelectorAll("img, video, canvas, .node-excalidraw, .node-pdfEmbed")].some((one) => {
        const r = one.getBoundingClientRect()
        return r.width > 0 && r.left < left + width && r.right > left && r.top < top + height && r.bottom > top
      })
    // The box the note scrolls in: the room either side of the column is its.
    const scroller = (): HTMLElement | null => {
      for (let at = dom.parentElement; at; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at
      return null
    }
    // Where the pill stands: in the middle under the column (null), or in the free margin beside it. It changes place
    // unseen and fades in where it lands: never a slide across the words, never a jump from one side to the other.
    const side = (to: "right" | "left" | "inner" | null): void => {
      const el = pill.current
      if (!el || (el.dataset.aside ?? null) === to) return
      el.style.visibility = "hidden"
      el.style.opacity = "0"
      if (to) el.dataset.aside = to
      else delete el.dataset.aside
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.visibility = ""
        requestAnimationFrame(() => (el.style.opacity = ""))
      }))
    }
    const look = (): void => {
      frame = 0
      const el = pill.current
      const at = el?.getBoundingClientRect()
      if (!el || !at) return tell(false)
      // The words end where the pill's own place begins (an offer drawn under them counts as words): never the note's
      // box, which keeps room for writing under a short note's last line.
      const place = holder?.parentElement
      let end = place?.isConnected ? (place.previousElementSibling ?? place).getBoundingClientRect().bottom : dom.getBoundingClientRect().bottom - parseFloat(getComputedStyle(dom).paddingBottom || "0")
      for (let next = dom.nextElementSibling; next; next = next.nextElementSibling) if (next.childElementCount) end = Math.max(end, next.getBoundingClientRect().bottom)
      // Its place in the middle under the column, wherever it stands now.
      const column = (place ?? dom).getBoundingClientRect()
      const middle = column.left + column.width / 2 - at.width / 2
      // The cheap test first, from where the words end: still below the pill (all through a long note), words are
      // under it. Past the last line, whatever sits under its two ends and middle must be bare page (Related cards
      // under a note). Only then is the page asked what is under a point.
      if (end <= at.top - 4 && bareAt(middle, at.top, at.width, at.height) && !onPicture(middle, at.top, at.width, at.height)) return (side(null), tell(true))
      // Vim's word on its own pill stays in sight as you write: the mode is what the keys will do. Never on a letter
      // (the owner, 12 Dec: "should float at the end of the note"; 13 Dec gate: "Normal" over the words in 8 walks): with
      // words under its place it stands in the free margin beside the column, the right first (line numbers live on the
      // left), and with no free margin either it steps aside, the caret's own shape saying the mode. With no pill drawn
      // round it (Paper, Brutal: plain words), it steps aside as the count does.
      if (!modeNow.current || /^(transparent|rgba\(0, 0, 0, 0\))$/.test(getComputedStyle(el).backgroundColor)) return (side(null), tell(false))
      // Its own place first, when nothing of the note lies under it there: no letter and no picture.
      const own = bareAt(middle, at.top, at.width, at.height)
      if (own && !onPicture(middle, at.top, at.width, at.height)) return (side(null), tell(true))
      // Else a free margin: the right first, then the left, past the line numbers' figures when they are on (on them,
      // "Normal" lay over the figures in the owner's narrow window). Never the free end of a line ("capa Insert f the
      // slice", the owner's 13 Dec screenshot: the line grew under it as they wrote).
      const view = (scroller() ?? dom).getBoundingClientRect()
      const right = column.right + 16
      if (right + at.width <= view.right - 8 && bareAt(right, at.top, at.width, at.height)) return (side("right"), tell(true))
      // The words' own right edge, inside a box wider than they are (a wide window's page): the room past it is margin too.
      const past = column.right - parseFloat(getComputedStyle(dom).paddingRight || "0") + 16
      if (past + at.width <= view.right - 8 && bareAt(past, at.top, at.width, at.height) && !onPicture(past, at.top, at.width, at.height)) return (el.style.setProperty("--mf-aside-x", `${Math.round(past - column.left)}px`), side("inner"), tell(true))
      const figures = [...(scroller()?.querySelectorAll(".mf-line") ?? [])].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0)
      const edge = Math.min(column.left, ...figures.map((r) => r.left))
      const left = edge - 16 - at.width
      if (left >= view.left + 8 && bareAt(left, at.top, at.width, at.height)) {
        el.style.setProperty("--mf-aside-past", `${Math.round(column.left - edge)}px`)
        return (side("left"), tell(true))
      }
      // Else inside the column, just past the longest line in sight, top to bottom (never the end of its own row, which
      // grows as you write: "capa Insert f the slice"): numbered lines in a wide window leave that room bare, and a
      // line typed out to it moves it on or sends it aside.
      const inner = column.right - parseFloat(getComputedStyle(dom).paddingRight || "0") - at.width
      const reach = Math.max(0, ...letters(view.top, view.bottom).map((r) => r.right)) + 32
      if (reach <= inner && bareAt(reach, at.top, at.width, at.height) && !onPicture(reach, at.top, at.width, at.height)) return (el.style.setProperty("--mf-aside-x", `${Math.round(reach - column.left)}px`), side("inner"), tell(true))
      // Only a picture under its own place and no margin free (a narrow window): it stays there, in sight, as the mode is
      // what the keys will do. With words there too, it steps aside and the caret's shape says the mode.
      return (side(null), tell(own))
    }
    // Once a frame at most, however many things asked in it.
    const check = (): void => void (frame ||= requestAnimationFrame(look))
    // Only a scroller that moves what is under the pill: one holding the note (any of them on the way up), or one
    // inside the note's own scroller (a row of cards after the words). The sidebar or a list beside it scrolling
    // asks nothing.
    const scrolled = (event: Event): void => {
      const target = event.target
      if (target instanceof Node && (target.contains(dom) || !!dom.parentElement?.contains(target))) check()
    }
    check()
    again.current = check
    // The mentions arrive after the words, and fold open and shut.
    const grows = new ResizeObserver(check)
    for (let next = dom.nextElementSibling; next; next = next.nextElementSibling) grows.observe(next)
    // The pane made wider or narrower (a split's divider) moves the pill: the foot's hole follows it.
    grows.observe(dom)
    document.addEventListener("scroll", scrolled, { capture: true, passive: true })
    window.addEventListener("resize", check)
    return () => {
      again.current = () => {}
      cancelAnimationFrame(frame)
      clearOfFoot(told.current, false)
      told.current = null
      grows.disconnect()
      document.removeEventListener("scroll", scrolled, { capture: true })
      window.removeEventListener("resize", check)
    }
  }, [dom, shows, holder])
  // Words come or go, or the mode: whether any now reach the pill is looked at again, in the next frame, once.
  useEffect(() => again.current(), [counts, mode])

  if (!editor || !counts) return null
  const keep = room ? <span data-count-room hidden /> : null
  // While the format bar is up it is the one floating thing: the count waits.
  if (picked && dom) return <>{keep}{barShown ? null : <PickedCount dom={dom} words={picked.words} characters={picked.characters} />}</>
  if (!shows) return keep
  const { words, characters } = counts

  const face = (
    <span
      ref={hold}
      data-clear={clear || undefined}
      // Centred under the page on a soft pill, the way Raycast Notes shows it.
      // Never under the pane's soft foot (blur-edge.tsx), whose blur read the mode word as a ghost of itself (the
      // owner, 6 Dec: "theres that bug again"; 8 Dec): no z-index in the page reaches over it, so the foot leaves the
      // pill's place out (clearOfFoot, above).
      // Tinted from the ink, so it shows on a page the colour of the background too (Paper). Its words in the ink at 80%
      // and a hairline round it: in muted grey on a 7% tint, "Normal" all but vanished in the dark look (R2, 13 Dec).
      // In the box, plain words with no pill: nothing there that looks like a button (Brutal outlines pills).
      className={`tiptap-word-count pointer-events-none absolute ${holder ? 'top-1.5' : 'bottom-2'} z-[6] left-1/2 -translate-x-1/2 data-[aside=right]:left-[calc(100%+1rem)] data-[aside=right]:translate-x-0 data-[aside=left]:left-auto data-[aside=left]:right-[calc(100%+1rem+var(--mf-aside-past,0px))] data-[aside=left]:translate-x-0 data-[aside=inner]:left-(--mf-aside-x) data-[aside=inner]:translate-x-0 px-2 py-0.5 text-xs whitespace-nowrap tabular-nums opacity-0 transition-opacity duration-200 data-clear:opacity-100 ${BOX ? 'text-muted-foreground' : 'rounded-full bg-[color-mix(in_oklab,var(--foreground)_10%,var(--background))] text-[color-mix(in_oklab,var(--foreground)_80%,var(--background))] shadow-[0_0_0_1px_color-mix(in_oklab,var(--foreground)_8%,transparent)]'}`}>
      {mode && <span data-vim-status role="status">{mode}</span>}
      {mode && counted && " · "}
      {counted && <>{num(words)} {words === 1 ? "word" : "words"} · {num(characters)} {characters === 1 ? "character" : "characters"}</>}
    </span>
  )
  // The room under the words is still kept by the marker (haligtree-editor.scss): the pill itself is in the scroller.
  return holder && dom ? <>{room ? <span data-count-room hidden /> : null}{createPortal(face, holder)}</> : face
}

/**
 * The selection's count, at the foot of what shows of the note (its scroller), wherever the note is scrolled to:
 * the whole note's count sits past its last line, out of sight in a long note.
 */
function PickedCount({ dom, words, characters }: { dom: HTMLElement; words: number; characters: number }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  // Never on the words being picked (quick capture's one-line pill has its foot on its one line): there it stays away.
  const chip = useRef<HTMLSpanElement>(null)
  const [onWords, setOnWords] = useState(false)
  useLayoutEffect(() => {
    const box = chip.current?.getBoundingClientRect()
    const selection = window.getSelection()
    if (!box || !selection?.rangeCount) return setOnWords(false)
    // Only the picked lines level with the chip are measured: the pick cut to the places just above and below it.
    // Measured whole, a long note's ⌘A laid out and measured every one of its picked lines.
    const band = selection.getRangeAt(0).cloneRange()
    const edge = dom.getBoundingClientRect().left + 1
    const above = document.caretPositionFromPoint(edge, box.top - 1)
    const below = document.caretPositionFromPoint(edge, box.bottom + 1)
    const start = above ? band.comparePoint(above.offsetNode, above.offset) : -1
    const end = below ? band.comparePoint(below.offsetNode, below.offset) : 1
    // The pick ends above the chip, or starts below it: no picked word can be under it.
    if (start > 0 || end < 0) return setOnWords(false)
    if (above && start === 0) band.setStart(above.offsetNode, above.offset)
    if (below && end === 0) band.setEnd(below.offsetNode, below.offset)
    setOnWords([...band.getClientRects()].some((one) => one.width > 0 && one.left < box.right && one.right > box.left && one.top < box.bottom && one.bottom > box.top))
  })
  useEffect(() => {
    const place = (): void => {
      let scroller: HTMLElement | null = dom.parentElement
      while (scroller && scroller !== document.body && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
      const box = (scroller && scroller !== document.body ? scroller : dom).getBoundingClientRect()
      const page = dom.getBoundingClientRect()
      // Above the note's "A thought for later…" bar where it has one: at the scroller's foot it sat over the bar's own
      // foot (13 Dec, read in a test's frames). The bar is in the scroller or beside it, in the same pane.
      let dock: Element | null = null
      for (let up: HTMLElement | null = scroller ?? null, steps = 0; up && up !== document.body && !dock && steps < 4; up = up.parentElement, steps++) dock = up.querySelector('[data-thought-dock]')
      const dockTop = dock?.getBoundingClientRect().height ? dock.getBoundingClientRect().top : Infinity
      const bottom = Math.min(box.bottom, window.innerHeight, dockTop)
      const x = page.left + page.width / 2
      const y = bottom - 12
      // Its own scroller scrolling leaves the foot where it was: then nothing is drawn again, frame after frame.
      setAt((now) => (now?.x === x && now.y === y ? now : { x, y }))
    }
    // Only a scroll that can move the foot: one of the scrollers holding the note. A list beside it asks nothing.
    const scrolled = (event: Event): void => void (event.target instanceof Node && event.target.contains(dom) && place())
    place()
    document.addEventListener("scroll", scrolled, { capture: true, passive: true })
    window.addEventListener("resize", place)
    return () => {
      document.removeEventListener("scroll", scrolled, { capture: true })
      window.removeEventListener("resize", place)
    }
  }, [dom])
  if (!at) return null
  return createPortal(
    <span
      ref={chip}
      data-picked-count
      data-on-words={onWords || undefined}
      style={{ left: at.x, top: at.y, visibility: onWords ? 'hidden' : undefined }}
      className="mf-frost pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-full border border-border bg-popover px-2.5 py-0.5 text-xs whitespace-nowrap text-popover-foreground tabular-nums shadow-[0_2px_8px_rgb(0_0_0/0.18)]">
      {num(words)} {words === 1 ? "word" : "words"} · {num(characters)} {characters === 1 ? "character" : "characters"} selected
    </span>,
    document.body
  )
}

/**
 * Vim's mode in a word, or null with Vim off: said in the count's own pill at the note's foot, where it is never over
 * the words, a grip or a line number (17 Nov: "Insert" sat under line 1's grip, "Normal" over a line number).
 */
function useVimWord(editor: Editor | null): { word: string | null; on: boolean } {
  const [word, setWord] = useState<string | null>(null)
  // Vim on in this note, held or not: the pill's room is kept on that (WordCount), its word shown only while held.
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!editor) return
    const read = (): void => {
      const vim = vimPluginKey.getState(editor.state)
      // A margin note or a caption being written in this note (extensions/words-field.ts) is where the caret is: the
      // mode said is that small editor's, so Esc inside a note is seen to have gone to normal mode there.
      const field = fieldIn(editor)
      const held = field?.isFocused ? field : editor
      const mode = held === editor ? vim?.mode : vimPluginKey.getState(held.state)?.mode
      // Only while this note holds the caret: a mode said under a page's writing that nobody is in read as the page
      // having put the caret there on its own (the Week's page, 27 Nov: "Insert" under "This week in notes"). Normal, the
      // mode you rest in, says nothing: only Insert and Visual are told (the owner, 16 Dec: "hide the normal pill unless
      // not in normal"); the caret's block says Normal.
      const next = !vim?.enabled || !held.isFocused || !mode ? null : mode === "insert" ? "Insert" : mode === "visual" || mode === "visualLine" ? "Visual" : null
      setWord((was) => (was === next ? was : next))
      setOn(!!vim?.enabled)
    }
    read()
    editor.on("transaction", read)
    editor.on("focus", read)
    editor.on("blur", read)
    const unfield = onFieldChange(read)
    return () => void (editor.off("transaction", read), editor.off("focus", read), editor.off("blur", read), unfield())
  }, [editor])
  return { word, on: !!editor && on }
}
