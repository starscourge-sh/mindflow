import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react"
import type { JSONContent } from "@tiptap/react"
import type { EditorView } from "@tiptap/pm/view"
import { PLACED, placeToOpen } from "@/lib/note-place"
import { headingPending } from "@/extensions/note-link"
import { markRoom } from "@/extensions/block-room"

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
 *   table), so nothing drawn here moves when the editor comes; what comes after simply appears under it. At the
 *   note's top, the strip under its title is held open at the height it last had.
 */

/** A note counts as long from this many blocks: below it the editor is made inside a frame anyway. */
export const LONG_BLOCKS = 400
/** About a tall window's worth of words, drawn from the document: past the screen's foot, never short of it. */
const ROOM = 9000
const MOST = 90

type Doc = JSONContent & { content: JSONContent[] }

/** The note's document when it is long enough for a first screen, and it is to open with nowhere else asked for. */
export function longDoc(content: unknown, shape: string, documentId: string | number | undefined): Doc | null {
  if (shape !== "document" || documentId == null || !content || typeof content !== "object" || Array.isArray(content)) return null
  const doc = content as JSONContent
  if (doc.type !== "doc" || !Array.isArray(doc.content) || doc.content.length < LONG_BLOCKS) return null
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
/** The strip under a note's title, as tall as it last stood: held open at the top of a note with no screen kept. */
const STRIP = "first-screen-strip"

/**
 * The screen of a long note as its editor draws it now, kept for the next time it opens: the column's elements
 * from a little above the scroller's top to a screen below its foot. Asked when the note comes to rest (opened,
 * scrolled), never on every scroll; a few dozen elements read, so it costs a millisecond or two.
 */
export function keepScreen(id: string, view: EditorView, scroller: HTMLElement): void {
  const dom = view.dom
  if (!dom.isConnected || !scroller.clientHeight || view.state.doc.childCount < LONG_BLOCKS) return
  const edge = scroller.getBoundingClientRect()
  const html: string[] = []
  const blocks: number[] = []
  let words = ""
  for (const one of dom.children) {
    if (!(one instanceof HTMLElement) || !one.getClientRects().length) continue
    const box = one.getBoundingClientRect()
    if (box.bottom < edge.top - 40) continue
    if (box.top > edge.bottom + edge.height) break
    if (one.hasAttribute("data-long-end")) continue
    let index = -1
    if (!one.classList.contains("ProseMirror-widget")) {
      try {
        const $at = view.state.doc.resolve(view.posAtDOM(one, 0))
        index = $at.depth ? $at.index(0) : -1
      } catch {
        index = -1
      }
    }
    if (index >= 0) words += `${index}\u0000${view.state.doc.child(index).textContent}\u0001`
    if (one.classList.contains("mf-property-holder")) try { localStorage.setItem(STRIP, String(Math.round(box.height))) } catch { /* kept for this run only */ }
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
    default:
      return null
  }
}

/** The blocks from `from` on: in order, until the room is full or a block only the editor draws. */
function screenFrom(doc: Doc, from: number): ReactNode[] {
  const out: ReactNode[] = []
  let used = 0
  for (let i = from; i < doc.content.length && out.length < MOST && used < ROOM; i++) {
    const one = block(doc.content[i], i)
    if (!one) break
    out.push(one)
    used += Math.max(80, textOf(doc.content[i]).length)
    // The strip under the title, held open as tall as it last stood, so the words under it are where they will be.
    if (i === 0 && from === 0) {
      const strip = Number(localStorage.getItem(STRIP)) || 0
      if (strip) out.push(<div key="strip" className="mf-property-holder" style={{ height: strip }} />)
    }
  }
  return out
}

/**
 * The first screen itself: the editor's wrapper, scroller and column (`wrapperClass`, `contentClass`, as Surface
 * sets them), its blocks from the kept place, and the scroller moved so the kept block's top stands where
 * note-place.ts puts it (that far above the scroller's top edge).
 */
export function FirstScreen({ doc, documentId, wrapperClass, contentClass, style }: { doc: Doc; documentId: string | number; wrapperClass: string; contentClass: string; style?: CSSProperties }): React.JSX.Element {
  const id = String(documentId)
  const place = placeToOpen(id)
  const at = place ? indexOf(doc, place) : 0
  const kept = keptFor(id, doc, at, !!place)
  // Dressed as the editor last dressed a long note: its classes and inline styles, so the words wrap at its width.
  const look = kept?.look ?? lastLook()
  const wrapper = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const column = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = scroller.current
    const holder = column.current
    if (!box || !holder) return
    dress(wrapper.current, look?.wrapper, style)
    dress(box, look?.scroller)
    dress(holder, look?.column)
    if (!kept) markRoom(holder)
    if (!place) return
    // The kept block: its element among those kept, else the first drawn (drawn from the document, it is the first).
    // Put there at once: the scroller may glide its scrolls (is-smooth).
    const target = kept ? holder.children[kept.blocks.indexOf(at)] : holder.firstElementChild
    if (target) box.scrollTo({ top: box.scrollTop + target.getBoundingClientRect().top - box.getBoundingClientRect().top + place.into, behavior: "instant" })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const columnProps = props(look?.column, "tiptap ProseMirror haligtree-editor")
  return (
    <div ref={wrapper} data-first-screen-wrapper {...props(look?.wrapper, wrapperClass)} style={look?.wrapper.style == null ? style : undefined} data-document={id}>
      <div ref={scroller} role="presentation" {...props(look?.scroller, contentClass)} {...{ [PLACED]: "" }}>
        {kept ? (
          <div ref={column} {...columnProps} data-first-screen="kept" aria-busy="true" dangerouslySetInnerHTML={{ __html: kept.html.join("") }} />
        ) : (
          <div ref={column} {...columnProps} data-first-screen="doc" aria-busy="true">{screenFrom(doc, at)}</div>
        )}
      </div>
    </div>
  )
}
