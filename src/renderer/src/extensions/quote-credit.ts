import { Extension } from "@tiptap/core"
import { Plugin } from "@tiptap/pm/state"
import type { EditorView } from "@tiptap/pm/view"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import { blocksOf } from "../lib/blocks-of.ts"
import { still } from "../lib/motion.ts"
import { creditOf } from "../lib/quote-credit.ts"
import { reached } from "./block-room.ts"

// The line of a quote that says who said it, marked "mf-quote-credit" (and `data-dashed` when it opens with a dash
// of its own), so it is drawn as a small upright credit under the quote's display italic (haligtree-editor.scss,
// "A quote"). Which line that is, is told from its words (lib/quote-credit.ts): nothing is kept in the note, so
// every quote already in a book, written here or brought in, is set this way.
//
// The mark goes on the line's own element, as extensions/block-room.ts puts its marks and for its reason: a note of
// kept quotes has hundreds, and a decoration on each is gone through for every block drawn on every key.
//
// A line being written is never turned into a credit under the caret: the second paragraph of a quote would shrink
// at its first word and grow back at its full stop. It is set as the caret leaves it, with a short fade; a line that
// is a credit already stays one while it is edited, for as long as it still reads as one.

const CREDIT = "mf-quote-credit"
type Kind = ReturnType<typeof creditOf>

const wears = (line: Element): Kind => (line.classList.contains(CREDIT) ? (line.hasAttribute("data-dashed") ? "dashed" : "plain") : null)

/** The lines in and under `holder` whose mark is not the one their words ask for, each with the one they ask for. */
function wanted(holder: Element, writing?: Element | null): [Element, Kind][] {
  const todo: [Element, Kind][] = []
  for (const quote of [...(holder.matches("blockquote") ? [holder] : []), ...holder.querySelectorAll("blockquote")]) {
    const lines = [...quote.children].filter((one) => !one.classList.contains("ProseMirror-widget"))
    // An empty line under the credit (Return was just pressed there) is not yet a line of the quote.
    const said = lines.filter((one) => one.textContent?.trim())
    for (const line of lines) {
      const has = wears(line)
      // The last line of two or more, and never the app's own caption of where a copy came from (`data-said-from`).
      const last = said.length > 1 && line === said.at(-1) && line.tagName === "P" && !line.hasAttribute("data-said-from")
      let want = last ? creditOf(line.textContent ?? "", said.at(-2)?.textContent ?? "") : null
      if (want && !has && line === writing) want = null
      if (want !== has) todo.push([line, want])
    }
  }
  return todo
}

function wear(line: Element, want: Kind): void {
  line.classList.toggle(CREDIT, !!want)
  line.toggleAttribute("data-dashed", want === "dashed")
}

/** The quotes in and under `holder` whose opening mark is to be taken off, or put back: the words bring their own, or it opens on no line of words. */
const marks = (holder: Element): [Element, boolean][] =>
  [...(holder.matches("blockquote") ? [holder] : []), ...holder.querySelectorAll("blockquote")].flatMap((quote): [Element, boolean][] => {
    const first = [...quote.children].find((one) => !one.classList.contains("ProseMirror-widget"))
    // A margin note is drawn inside the line it stands beside: its words are not the quote's.
    const words = [...(first?.childNodes ?? [])].filter((one) => !(one instanceof Element && one.classList.contains("ProseMirror-widget"))).map((one) => one.textContent).join("")
    const own = !!first && (first.tagName !== "P" || /^\s*["'\u201C\u2018\u00AB]/.test(words))
    return own === quote.hasAttribute("data-own-mark") ? [] : [[quote, own]]
  })

/** The same marks on quotes drawn outside an editor (a long note's first screen, drawn before its editor is made). */
export function markCredits(holder: Element): void {
  for (const [line, want] of wanted(holder)) wear(line, want)
  for (const [quote, own] of marks(holder)) quote.toggleAttribute("data-own-mark", own)
}

/** A top-level block that can hold a quote: anything but a line of words, a heading, a rule or code. */
const mayHold = (one: Element): boolean => !/^(?:P|H[1-6]|HR|PRE)$/.test(one.tagName)

/**
 * `settle`: a line that turns into a credit fades into its new look, as one just left by the caret does.
 * `away`: the caret is no longer in the note, so no line is still being written.
 */
function paint(view: EditorView, holders: Iterable<Element | null | undefined>, settle = false, away = false): void {
  const head = !away && view.editable && view.hasFocus() ? view.domAtPos(view.state.selection.head).node : null
  const writing = (head instanceof Element ? head : head?.parentElement)?.closest("p") ?? null
  const within = [...new Set(holders)].filter((one): one is Element => !!one && mayHold(one))
  const todo = within.flatMap((one) => wanted(one, writing))
  const own = within.flatMap(marks)
  if (!todo.length && !own.length) return
  // ProseMirror is not told: a mark is no change to the note (block-room.ts).
  const watch = (view as unknown as { domObserver: { stop: () => void; start: () => void } }).domObserver
  const quietly = (change: () => void): void => (watch.stop(), change(), watch.start())
  quietly(() => {
    for (const [quote, has] of own) quote.toggleAttribute("data-own-mark", has)
    for (const [line, want] of todo) {
      wear(line, want)
      if (!settle || !want || still()) continue
      line.setAttribute("data-settling", "")
      line.addEventListener("animationend", () => view.isDestroyed || quietly(() => line.removeAttribute("data-settling")), { once: true })
    }
  })
}

/** The top-level block the position `pos` is in, as an element. */
function blockOf(view: EditorView, pos: number): Element | null {
  let node: Node | null = view.domAtPos(Math.min(pos, view.state.doc.content.size)).node
  while (node && node.parentNode !== view.dom) node = node.parentNode
  return node instanceof Element ? node : null
}

/** The elements of the top-level blocks from index `first` to `last`, on the page or not (block-room.ts `paint`). */
function blocksAt(view: EditorView, first: number, last: number): Element[] {
  const { doc } = view.state
  const found: Element[] = []
  let index = 0
  for (const one of blocksOf(view)) {
    if (index > last) break
    const node = (one as unknown as { pmViewDesc?: { node?: ProseMirrorNode } }).pmViewDesc?.node
    if (!node || node !== doc.maybeChild(index)) continue
    if (index >= first) found.push(one)
    index++
  }
  return found
}

export const QuoteCredit = Extension.create({
  name: "quoteCredit",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        view: (view) => {
          paint(view, blocksOf(view))
          return {
            update: (view, prev) => {
              const { doc, selection } = view.state
              if (doc !== prev.doc) {
                // Only the blocks a change reached are asked again, and the one after them (block-room.ts `reached`).
                const at = reached(prev.doc, doc)
                return at ? paint(view, blocksAt(view, at[0], at[1]), true) : undefined
              }
              // The caret moved and the note did not: the line it left may be a credit now.
              if (!selection.eq(prev.selection)) paint(view, [blockOf(view, prev.selection.head), blockOf(view, selection.head)], true)
            },
          }
        },
        props: {
          handleDOMEvents: {
            // Focus gone from the note: the line being written is written.
            blur: (view) => (paint(view, [blockOf(view, view.state.selection.head)], true, true), false),
          },
        },
      }),
    ]
  },
})
