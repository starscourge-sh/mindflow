import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import type { JSONContent } from "@tiptap/react"
import type { EditorView } from "@tiptap/pm/view"
import { PLACED, placeToOpen } from "@/lib/note-place"
import { headingPending } from "@/extensions/note-link"
import { markRoom } from "@/extensions/block-room"
import { markCredits } from "@/extensions/quote-credit"
import { countsFrom, labelMarks, lineNumbersShown, linesRoomOf, newMark, rowsOfElement, setMarks } from "@/extensions/line-numbers"
import { TocRail, useRailOn, useRailStays } from "@/components/toc/toc-rail"
import { WORDS_A_MINUTE, leaveStanding, railFoot, railRoom, storedHeadings, type Stood } from "@/components/toc/rail-first"
import { linesOf, storedWords } from "@/lib/stored-size"

/**
 * A long note's first screen of words, drawn at once, before its editor is made.
 *
 * Making the editor for a note of thousands of blocks takes most of a second ("Exam Cliff Notes", 6,672 blocks:
 * about 0.7 s), and nothing of the note showed until it was done. So a long note is first drawn read-only, in the
 * very wrapper, scroller and column the editor draws it in, at the place it will open at (where it was left,
 * lib/note-place.ts); the editor is made in the next task, once that frame is on the screen, and takes its place in
 * the same commit that removes this one, so no frame shows both or neither (HaligtreeEditor, `Opening`).
 *
 * What is drawn, best first:
 * - the screen as the editor itself last drew it, kept as the note was read (`keepScreen`): its own elements, the
 *   strip under the title and every block's classes included, so the editor arriving changes nothing the eye can
 *   see. Used only while it still matches the note: the same number of blocks, the same words in the blocks it
 *   shows, and the place the note opens at among them.
 * - else, from the stored document: its blocks as the editor draws them (a paragraph as `p.mf-p`, a heading as
 *   `h2.mf-h`, lists, quotes), up to the first kind only the editor knows the height of (a picture, a card, a
 *   table), so nothing drawn here moves when the editor comes; what comes after simply appears under it. The
 *   strip under the title is the note's own strip component, read-only, and the line numbers' room is worked out as
 *   line-numbers.ts works it out.
 * Whichever it is drawn from, the three things the editor draws round the words are drawn here too, in the same places
 * and sizes: the line numbers in the margin (line-numbers.ts `setMarks`, the one that sets them there), the contents
 * rail at the right (table-of-contents.tsx's own rail, from the stored headings), and the note's size, in the page's bar
 * (count/note-size.tsx, from the stored note). The first frame is the final layout, and the editor taking over changes
 * nothing the eye can see: nothing pops in among the words.
 */

/**
 * Whether a note's editor would miss the 150 ms budget, by what making it costs: the size of the note, not its count
 * of blocks. Measured on the owner's books (27 Nov, load under 4): an 80-block note of 89 KB took about 200 ms to
 * show its words through its editor, so the line is drawn well below that, at about 6 KB of words or 40 blocks.
 * Read from the stored document with a walk that stops as soon as either is reached.
 */
const WORTH_WORDS = 6000
const WORTH_BLOCKS = 40
function worthIt(doc: JSONContent): boolean {
  if ((doc.content?.length ?? 0) >= WORTH_BLOCKS) return true
  let words = 0
  const walk = (node: JSONContent): boolean => {
    if (node.type === "text") words += node.text?.length ?? 0
    else for (const child of node.content ?? []) if (walk(child)) return true
    return words >= WORTH_WORDS
  }
  return walk(doc)
}
/** About a tall window's worth of words, drawn from the document: past the screen's foot, never short of it. */
const ROOM = 9000
const MOST = 90

type Doc = JSONContent & { content: JSONContent[] }

/** The note's document when it is long enough for a first screen, and it is to open with nowhere else asked for. */
export function longDoc(content: unknown, shape: string, documentId: string | number | undefined): Doc | null {
  if (shape !== "document" || documentId == null || !content || typeof content !== "object" || Array.isArray(content)) return null
  const doc = content as JSONContent
  if (doc.type !== "doc" || !Array.isArray(doc.content) || !worthIt(doc)) return null
  // A link to a heading in it: the editor goes there, a screen nobody can draw from here.
  if (headingPending(String(documentId))) return null
  return doc as Doc
}

/** A stored node's words, as ProseMirror's `textContent` reads them: its text nodes, in order. */
const textOf = (node: JSONContent): string => (node.type === "text" ? node.text ?? "" : (node.content ?? []).map(textOf).join(""))
/** A short fingerprint of words: enough to tell a screen kept from one since changed. */
function hashOf(text: string): string {
  let hash = 2166136261
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return `${text.length}:${(hash >>> 0).toString(36)}`
}

/** How much of a document one stored node takes (ProseMirror's nodeSize): to find a place kept before its index was. */
const ATOMS = new Set(["hardBreak", "image", "horizontalRule", "imagePlaceholder", "attachment", "youtube", "bookmark", "excalidraw", "graph", "mention", "noteLink", "inlineMath", "blockMath", "emoji"])
function sizeOf(node: JSONContent): number {
  if (node.type === "text") return node.text?.length ?? 0
  if (!node.content?.length) return ATOMS.has(node.type ?? "") ? 1 : 2
  let size = 2
  for (const child of node.content) size += sizeOf(child)
  return size
}
/** The top block a kept place starts at: its index, else worked out from its position in the note. */
function indexOf(doc: Doc, place: { block: number; index: number | null }): number {
  if (place.index !== null) return Math.min(place.index, doc.content.length - 1)
  let at = 0
  for (let i = 0; i < doc.content.length; i++) {
    if (at >= place.block) return i
    at += sizeOf(doc.content[i])
  }
  return doc.content.length - 1
}

// ---- The screen as the editor last drew it ----

/** One long note's screen, as its editor drew it: its elements, which top block each is (-1: not a block), and what they said. */
type Kept = { count: number; html: string[]; blocks: number[]; hash: string; top: boolean; look: Look }
/**
 * The wrapper's, scroller's and column's own attributes as the editor last set them: classes, inline styles (the room
 * line numbers take, line-numbers.ts `roomy`) and data marks, so the words drawn here wrap at the same width.
 */
type Look = { wrapper: Record<string, string>; scroller: Record<string, string>; column: Record<string, string> }
/** The look of the last long note drawn, for a note with no screen of its own kept: the same settings dress every note. */
const LOOK = "first-screen-look"
function lastLook(): Look | null {
  try {
    return JSON.parse(localStorage.getItem(LOOK) ?? "null") as Look | null
  } catch {
    return null
  }
}
const attrsOf = (element: Element | null): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const attribute of element?.attributes ?? []) if (attribute.name === "class" || attribute.name === "style" || attribute.name.startsWith("data-")) out[attribute.name] = attribute.value
  return out
}
/** An element's kept class and data marks as React props (its inline style is laid on as it is, `dress`); without them, the class given. */
function props(kept: Record<string, string> | undefined, className: string): Record<string, string> {
  if (!kept) return { className }
  const out: Record<string, string> = {}
  for (const [name, value] of Object.entries(kept)) if (name !== "class" && name !== "style") out[name] = value
  out.className = kept.class ?? className
  return out
}
/** The kept inline style, word for word, before the frame is painted. */
const dress = (element: HTMLElement | null, kept: Record<string, string> | undefined, extra?: CSSProperties): void => {
  if (!element || kept?.style == null) return
  element.setAttribute("style", kept.style)
  if (extra) Object.assign(element.style, extra)
}
const SCREENS = "first-screens"
const KEEP = 8
const keyOf = (id: string): string => `${SCREENS}:${id}`

/**
 * The screen of a long note as its editor draws it now, kept for the next time it opens: the column's elements
 * from a little above the scroller's top to a screen below its foot. Asked when the note comes to rest (opened,
 * scrolled), never on every scroll; a few dozen elements read, so it costs a millisecond or two.
 */
export function keepScreen(id: string, view: EditorView, scroller: HTMLElement): void {
  const dom = view.dom
  if (!dom.isConnected || !scroller.clientHeight || (view.state.doc.childCount < WORTH_BLOCKS && view.state.doc.content.size < WORTH_WORDS)) return
  const edge = scroller.getBoundingClientRect()
  const html: string[] = []
  const blocks: number[] = []
  let words = ""
  for (const one of dom.children) {
    if (!(one instanceof HTMLElement) || !one.getClientRects().length) continue
    const box = one.getBoundingClientRect()
    if (box.bottom < edge.top - 40) continue
    if (box.top > edge.bottom + edge.height) break
    // Nor the word count's place, stuck to the pane's foot (word-count.tsx): no words of the note.
    if (one.hasAttribute("data-long-end") || one.hasAttribute("data-count-holder")) continue
    let index = -1
    if (!one.classList.contains("ProseMirror-widget")) {
      try {
        const $at = view.state.doc.resolve(view.posAtDOM(one, 0))
        // A block that is one thing whole (a picture, a card) is found between blocks, at depth 0: the block after that place.
        index = $at.index(0) < view.state.doc.childCount ? $at.index(0) : -1
      } catch {
        index = -1
      }
    }
    if (index >= 0) words += `${index}\u0000${view.state.doc.child(index).textContent}\u0001`
    html.push(one.outerHTML)
    blocks.push(index)
  }
  if (!blocks.some((one) => one >= 0)) return
  const look: Look = { wrapper: attrsOf(scroller.closest(".haligtree-editor-wrapper")), scroller: attrsOf(scroller), column: attrsOf(dom) }
  const kept: Kept = { count: view.state.doc.childCount, html, blocks, hash: hashOf(words), top: scroller.scrollTop < 1, look }
  try {
    localStorage.setItem(LOOK, JSON.stringify(look))
    const ids = (JSON.parse(localStorage.getItem(SCREENS) ?? "[]") as string[]).filter((one) => one !== id)
    ids.push(id)
    for (const old of ids.splice(0, Math.max(0, ids.length - KEEP))) localStorage.removeItem(keyOf(old))
    localStorage.setItem(keyOf(id), JSON.stringify(kept))
    localStorage.setItem(SCREENS, JSON.stringify(ids))
  } catch {
    // Kept for this run only: the next open draws from the document.
  }
}

/** The kept screen, if it still matches the note and holds the block it opens at (at the top: kept at the top). */
function keptFor(id: string, doc: Doc, at: number, placed: boolean): Kept | null {
  try {
    const kept = JSON.parse(localStorage.getItem(keyOf(id)) ?? "null") as Kept | null
    // One block more in the editor than stored is its own empty line after a closing block (trailingNode).
    if (!kept?.look || kept.count < doc.content.length || kept.count > doc.content.length + 1 || !kept.blocks.includes(at) || (!placed && !kept.top)) return null
    let words = ""
    for (const index of kept.blocks) if (index >= 0) words += `${index}\u0000${textOf(doc.content[index] ?? {})}\u0001`
    return hashOf(words) === kept.hash ? kept : null
  } catch {
    return null
  }
}

// ---- From the stored document ----

const MARKS: Record<string, string> = { bold: "strong", italic: "em", code: "code", strike: "s", underline: "u", highlight: "mark", subscript: "sub", superscript: "sup" }

/** One run of words with its marks, as the editor's marks draw them; null when it holds what only the editor draws. */
function inline(nodes: JSONContent[] | undefined): ReactNode[] | null {
  const out: ReactNode[] = []
  for (const [i, node] of (nodes ?? []).entries()) {
    if (node.type === "hardBreak") {
      out.push(<br key={i} />)
      continue
    }
    if (node.type !== "text") return null
    let drawn: ReactNode = node.text ?? ""
    for (const mark of node.marks ?? []) {
      const Name = MARKS[mark.type] as "strong" | undefined
      if (Name) drawn = <Name>{drawn}</Name>
      else if (mark.type === "link") drawn = <a href={String(mark.attrs?.href ?? "")} onClick={(event) => event.preventDefault()}>{drawn}</a>
      // A comment, a footnote, a colour: drawn by the editor alone.
      else return null
    }
    out.push(<span key={i} className="contents">{drawn}</span>)
  }
  return out
}

/** A block as the editor draws it, or null for a kind only it draws. */
function block(node: JSONContent, key: number): ReactNode | null {
  const parts = (): ReactNode[] | null => {
    const inside: ReactNode[] = []
    for (const [k, part] of (node.content ?? []).entries()) {
      const one = block(part, k)
      if (!one) return null
      inside.push(one)
    }
    return inside
  }
  switch (node.type) {
    case "paragraph": {
      const run = inline(node.content)
      return run && <p key={key} className="mf-p">{run.length ? run : <br className="ProseMirror-trailingBreak" />}</p>
    }
    case "heading": {
      const run = inline(node.content)
      const H = `h${Math.min(4, Math.max(1, Number(node.attrs?.level) || 1))}` as "h1"
      return run && <H key={key} className="mf-h">{run}</H>
    }
    case "bulletList":
    case "orderedList": {
      const items: ReactNode[] = []
      for (const [i, item] of (node.content ?? []).entries()) {
        if (item.type !== "listItem") return null
        const inside = block({ ...item, type: "blockquote" }, i)
        if (!inside) return null
        items.push(<li key={i}>{(inside as React.ReactElement<{ children: ReactNode }>).props.children}</li>)
      }
      return node.type === "bulletList" ? <ul key={key}>{items}</ul> : <ol key={key} start={Number(node.attrs?.start) || 1}>{items}</ol>
    }
    case "blockquote": {
      const inside = parts()
      return inside && <blockquote key={key}>{inside}</blockquote>
    }
    // A divider, as its node draws it (horizontal-rule-node-extension.ts): a box holding the rule.
    case "horizontalRule":
      return <div key={key} data-type="horizontalRule" contentEditable={false}><hr /></div>
    default:
      return null
  }
}

/** Where the strip under the title goes, as property-lines.ts `spot` puts it: after the title line, else at the very start. */
const stripAfterTitle = (doc: Doc, top: boolean): boolean => {
  const first = doc.content[0]
  return !top && ["paragraph", "heading"].includes(first?.type ?? "") && !(doc.content.length > 1 && !textOf(first).trim())
}

/**
 * The blocks from `from` on: in order, until the room is full or a block only the editor draws. At the note's top,
 * the strip under its title is the note's own (`strip`, the same component the editor draws there, read-only), in the
 * same holder, so the words under it stand where the editor's will.
 */
function screenFrom(doc: Doc, from: number, strip: ReactNode, stripFirst: boolean): ReactNode[] {
  const out: ReactNode[] = []
  const holder = (): ReactNode => (
    <div key="strip" className="mf-property-holder ProseMirror-widget" contentEditable={false} inert>
      <div className="mf-property-strip" contentEditable={false}>{strip}</div>
    </div>
  )
  const after = stripAfterTitle(doc, stripFirst)
  if (strip && from === 0 && !after) out.push(holder())
  let used = 0
  for (let i = from; i < doc.content.length && out.length < MOST && used < ROOM; i++) {
    const one = block(doc.content[i], i)
    if (!one) break
    out.push(one)
    used += Math.max(80, textOf(doc.content[i]).length)
    if (strip && i === 0 && after) out.push(holder())
  }
  return out
}

/**
 * The room the line numbers take, as line-numbers.ts `roomy` gives it: the fold arrow's room, the column as wide as
 * the note's last number, the grip, 2px; the column's left room grows by what is missing. Worked out here from the
 * stored note, with the column of numbers (`layer`, made with its digits) measured in place, so the words wrap where
 * the editor's will.
 */
function makeRoom(layer: HTMLElement, wrapper: HTMLElement, column: HTMLElement): void {
  column.setAttribute("data-lines", "")
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const grip = wrapper.classList.contains("has-handles") ? 4 + 1.5 * rem : 0
  const need = 1.75 * rem + layer.getBoundingClientRect().width + grip + 2
  column.style.paddingLeft = ""
  const edge = column.getBoundingClientRect().left - wrapper.getBoundingClientRect().left
  const base = parseFloat(getComputedStyle(column).paddingLeft) || 0
  const extra = Math.max(0, Math.ceil(need - (edge + base)))
  column.style.paddingLeft = extra ? `${base + extra}px` : ""
  linesRoomOf(wrapper).style.setProperty("--mf-lines-extra", `${extra}px`)
}

/** The blocks drawn, in order, each with its place among the note's top-level blocks (a widget is no block). */
function drawnBlocks(column: HTMLElement, kept: Kept | null, from: number): { element: HTMLElement; index: number }[] {
  const out: { element: HTMLElement; index: number }[] = []
  let next = from
  for (const [k, one] of [...column.children].entries()) {
    if (!(one instanceof HTMLElement)) continue
    if (kept) {
      if ((kept.blocks[k] ?? -1) >= 0) out.push({ element: one, index: kept.blocks[k] })
    } else if (!one.classList.contains("ProseMirror-widget")) out.push({ element: one, index: next++ })
  }
  return out
}

/**
 * The margin's numbers for the blocks drawn, in the column of numbers the editor's gutter draws (`layer`): each on its
 * block's first line, as line-numbers.ts sets them, the caret's line (the note's first, where the editor opens it)
 * a step up. The first screen has the numbers of the blocks it shows; the editor adds those of the blocks below.
 */
function drawLines(doc: Doc, layer: HTMLElement, column: HTMLElement, drawn: { element: HTMLElement; index: number }[]): void {
  const rows: HTMLElement[] = []
  const numbers: number[] = []
  let before = 0
  let upTo = 0
  for (const { element, index } of drawn) {
    for (; upTo < index; upTo++) before += linesOf(doc.content[upTo] ?? {})
    if (element.hasAttribute("data-off") || element.classList.contains("mf-fold-hidden") || element.classList.contains("mf-tags-twice")) continue
    const start = rows.length
    rowsOfElement(element, rows)
    for (let n = start; n < rows.length; n++) numbers.push(before + 1 + n - start)
  }
  const marks = rows.map(() => layer.appendChild(newMark()))
  setMarks(marks, rows, column, column.firstElementChild, new Map())
  labelMarks(layer, marks, numbers, 1, countsFrom(column))
}

/**
 * Where the reader is, as the rail's own reading says it (table-of-contents.tsx `useReading`): the last heading whose
 * top has passed the reading line a little under the top of the scroller, and the minutes of words left from the block
 * at the top of the view down. A note drawn here is long and its scroll height is only what is drawn, so the line
 * sits at the top, where the editor's does but for the note's last screen.
 */
function readingOf(doc: Doc, heads: ReturnType<typeof storedHeadings>, drawn: { element: HTMLElement; index: number }[], box: HTMLElement, from: number): { at: number; minutes: number } {
  const view = box.getBoundingClientRect()
  const line = view.top + Math.min(120, view.height * 0.25)
  const tops = new Map(drawn.map(({ element, index }) => [index, element]))
  const first = drawn[0]?.index ?? 0
  let at = -1
  for (const [n, head] of heads.entries()) {
    const element = head.block < first ? null : tops.get(head.block)
    if (head.block >= first && (!element || element.getBoundingClientRect().top > line)) break
    at = n
  }
  let words = 0
  for (let i = from; i < doc.content.length; i++) words += storedWords(doc.content[i])
  return { at, minutes: Math.ceil(words / WORDS_A_MINUTE) }
}

/**
 * The first screen itself: the editor's wrapper, scroller and column (`wrapperClass`, `contentClass`, as Surface
 * sets them), its blocks from the kept place, and the scroller moved so the kept block's top stands where
 * note-place.ts puts it (that far above the scroller's top edge).
 */
export function FirstScreen({ doc, documentId, wrapperClass, contentClass, style, strip, stripFirst = false, numbered = true, outline = true, railHead }: { doc: Doc; documentId: string | number; wrapperClass: string; contentClass: string; style?: CSSProperties; /** The note's strip under its title (the editor's `belowTitle`). */ strip?: ReactNode; stripFirst?: boolean; /** Whether the editor would number its lines (it can be written in, and is a page's note). */ numbered?: boolean; /** Whether the editor would draw its contents rail. */ outline?: boolean; /** The rail's head (toc/rail-head.tsx), handed in: it reaches this file through the page's parts. */ railHead: (minutes: number) => ReactNode }): React.JSX.Element {
  const id = String(documentId)
  const place = placeToOpen(id)
  const at = place ? indexOf(doc, place) : 0
  const kept = keptFor(id, doc, at, !!place)
  // Dressed as the editor last dressed a long note: its classes and inline styles, so the words wrap at its width. From
  // the document, the column's own room is this note's (`makeRoom`), never another note's.
  const look = kept?.look ?? lastLook()
  const own = kept ? look : look && { ...look, column: Object.fromEntries(Object.entries(look.column).filter(([name]) => name !== "style" && name !== "data-lines")) }
  const wrapper = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const column = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const noRow = useRef<HTMLButtonElement>(null)
  // The contents rail, as the editor's draws it (table-of-contents.tsx): from the stored headings, standing where it
  // will stand once the room beside the words is measured, in this same frame.
  const heads = useMemo(() => (outline ? storedHeadings(doc) : []), []) // eslint-disable-line react-hooks/exhaustive-deps
  const rail = useRailOn()
  const stays = useRailStays()
  const railDrawn = rail && heads.length >= 2
  const [stood, setStood] = useState<Stood | null>(null)
  useLayoutEffect(() => {
    const box = scroller.current
    const holder = column.current
    if (!box || !holder || !wrapper.current) return
    dress(wrapper.current, own?.wrapper, style)
    dress(box, own?.scroller)
    dress(holder, own?.column)
    // The room at the right for the rail first: it narrows the words, and the numbers stand beside the words as laid out.
    const wide = nav.current ? railRoom(nav.current, holder, rail, stays) : null
    // The margin's numbers, when the editor would draw them: its column of numbers made here, with the digits of the
    // note's last number, as line-numbers.ts makes it.
    const lines = numbered && lineNumbersShown() && !wrapper.current.closest("[data-room]")
    const layer = document.createElement("div")
    if (lines) {
      layer.className = "mf-lines"
      layer.setAttribute("aria-hidden", "true")
      layer.style.setProperty("--mf-line-digits", String(Math.max(2, String(doc.content.reduce((sum, one) => sum + linesOf(one), 0)).length)))
      box.append(layer)
    }
    if (!kept) {
      markRoom(holder)
      // Each quote's credit, as quote-credit.ts marks it: a line's height hangs on it, so before the rows are read.
      markCredits(holder)
      // The block under the strip, as block-room.ts `under` marks it.
      holder.querySelector(":scope > .mf-property-holder + *")?.classList.add("mf-under-widget")
      if (lines) makeRoom(layer, wrapper.current, holder)
    }
    if (place) {
      // The kept block: its element among those kept, else the first drawn (drawn from the document, it is the first).
      // Put there at once: the scroller may glide its scrolls (is-smooth).
      const target = kept ? holder.children[kept.blocks.indexOf(at)] : holder.firstElementChild
      if (target) box.scrollTo({ top: box.scrollTop + target.getBoundingClientRect().top - box.getBoundingClientRect().top + place.into, behavior: "instant" })
    }
    const drawn = drawnBlocks(holder, kept, at)
    if (lines) {
      layer.style.setProperty("--mf-lines-pad", getComputedStyle(holder).paddingLeft)
      drawLines(doc, layer, holder, drawn)
    }
    if (nav.current) {
      const reading = readingOf(doc, heads, drawn, box, place ? at : 0)
      const now = { wide, ...reading }
      setStood(now)
      leaveStanding(id, now)
    }
    // Made again as the effect runs twice (a development run's StrictMode): the column of numbers goes, a new one is made.
    return () => layer.remove()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const columnProps = props(own?.column, "tiptap ProseMirror haligtree-editor")
  const wideNow = stood?.wide
  return (
    <div ref={wrapper} data-first-screen-wrapper {...props(own?.wrapper, wrapperClass)} style={own?.wrapper.style == null ? style : undefined} data-document={id}>
      <div ref={scroller} role="presentation" {...props(own?.scroller, contentClass)} {...{ [PLACED]: "" }}>
        {kept ? (
          <div ref={column} {...columnProps} data-first-screen="kept" aria-busy="true" dangerouslySetInnerHTML={{ __html: kept.html.join("") }} />
        ) : (
          <div ref={column} {...columnProps} data-first-screen="doc" aria-busy="true">{screenFrom(doc, at, strip ?? null, stripFirst)}</div>
        )}
      </div>
      {railDrawn && (
        <div className="mf-rail-hold">
        <nav ref={nav} className="tiptap-toc mf-rail" data-wide={wideNow ? "" : undefined} data-settled="" style={wideNow ? { left: wideNow.left, right: "auto", maxWidth: wideNow.width } : undefined} tabIndex={-1} aria-label="Document outline">
          <div className="tiptap-toc-list mf-more">
            <TocRail entries={heads} active={stood?.at ?? -1} keyed={null} activeRef={noRow} rowId={(index) => `toc-${index}`} spread={!!wideNow} scroller={scroller.current}
              head={railHead(stood?.minutes ?? 0)} foot={railFoot(stood && stood.at >= 0 ? heads[stood.at]?.text : undefined)} />
          </div>
        </nav>
        </div>
      )}
    </div>
  )
}
