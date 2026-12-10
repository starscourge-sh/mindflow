import type { JSONContent } from "@tiptap/core"
import { wordsIn } from "./note-size"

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

/** The words in a stored block: blocks and breaks and pictures divide words, as the count's own separators do. */
export function storedWords(node: JSONContent): number {
  const text = (one: JSONContent): string => (one.type === "text" ? one.text ?? "" : ` ${(one.content ?? []).map(text).join("")} `)
  return wordsIn(text(node))
}

/** The lines and words of a stored note, or null when it is not a stored document (words in Markdown, or nothing). */
export function storedSize(body: unknown): { lines: number; words: number } | null {
  const doc = body as JSONContent | null
  if (!doc || typeof doc !== "object" || Array.isArray(doc) || doc.type !== "doc" || !Array.isArray(doc.content)) return null
  return { lines: doc.content.reduce((sum, one) => sum + linesOf(one), 0), words: doc.content.reduce((sum, one) => sum + storedWords(one), 0) }
}
