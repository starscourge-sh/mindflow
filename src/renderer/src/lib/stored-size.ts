import type { JSONContent } from "@tiptap/core"
import { keptLineAtEnd, wordsIn } from "./note-size.ts"

/**
 * A note's size read from the note as it is stored, with no editor made: what a long note's first screen, its margin
 * numbers, its contents rail and the page's bar draw before the editor exists (first-screen.tsx), counted as lib/note-size.ts
 * counts an open note, so the editor arriving says the same numbers.
 */

/** How many lines the margin numbers in a stored block: lib/note-size.ts `linesIn`, read from the stored blocks. */
const LIST_KINDS = new Set(["bulletList", "orderedList", "taskList"])
export function linesOf(node: JSONContent): number {
  if (LIST_KINDS.has(node.type ?? "")) return (node.content ?? []).reduce((sum, item) => sum + 1 + (item.content ?? []).reduce((inner, child) => inner + (LIST_KINDS.has(child.type ?? "") ? linesOf(child) : 0), 0), 0)
  if (node.type === "blockquote") return Math.max(1, (node.content ?? []).reduce((sum, child) => sum + linesOf(child), 0))
  return 1
}

/** The words in a stored block: blocks and breaks and pictures divide words, and a link to a note counts as the words it shows (lib/note-size.ts `shown`). Without those “Start here” said 1,263 words, then 1,384 as its editor came. */
export function storedWords(node: JSONContent): number {
  const text = (one: JSONContent): string =>
    one.type === "text" ? one.text ?? "" : one.type === "noteLink" ? ` ${one.attrs?.text || one.attrs?.label || ""} ` : ` ${(one.content ?? []).map(text).join("")} `
  return wordsIn(text(node))
}

/** The lines and words of a stored note, or null when it is not a stored document (words in Markdown, or nothing). */
export function storedSize(body: unknown): { lines: number; words: number } | null {
  const doc = body as JSONContent | null
  if (!doc || typeof doc !== "object" || Array.isArray(doc) || doc.type !== "doc" || !Array.isArray(doc.content)) return null
  const last = doc.content.at(-1)
  const before = doc.content.length > 1 ? doc.content.at(-2) : null
  // Without the editor's own empty line at its end, as the open note's count leaves it out (lib/note-size.ts sizeShown).
  const kept = keptLineAtEnd(last ? { type: last.type ?? "", empty: !last.content?.length } : null, before ? { type: before.type ?? "" } : null) ? 1 : 0
  return { lines: doc.content.reduce((sum, one) => sum + linesOf(one), 0) - kept, words: doc.content.reduce((sum, one) => sum + storedWords(one), 0) }
}
