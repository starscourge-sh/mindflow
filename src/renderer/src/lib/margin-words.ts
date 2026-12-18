import type { JSONContent } from "@tiptap/core"
import type { Mark, MarkType, Node as PMNode } from "@tiptap/pm/model"
import type { EditorState, Transaction } from "@tiptap/pm/state"

/**
 * A margin note tied to words, not to a block (the owner, 18 Dec: "go ahead, tie margin notes to words"). The note is a
 * mark on the words it is about, its own words in the mark (`margin`), so it goes wherever they go: rewrapped, split by
 * ↵, joined by ⌫, dragged, cut and pasted, a line turned into a heading, a quote, a list item, a callout or a toggle.
 * Where a change takes its words and not their line, `tiedKept` gives it the next word on that line; into code, which
 * holds no marks, the code block's own note (`margin`) takes it. A whole line deleted takes its note with it.
 */
export const WORD_MARK = "marginNote"

export const newNoteId = (): string => Math.random().toString(36).slice(2, 10)

export type Tied = { id: string; from: number; to: number; text: string; line: number }

/** Every note tied to words in the document, by id: its words' first and last place, its line's start. */
export function notesIn(doc: PMNode): Map<string, Tied[]> {
  const found = new Map<string, Tied[]>()
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    node.forEach((child, offset) => {
      for (const mark of child.marks) {
        if (mark.type.name !== WORD_MARK || !mark.attrs.id) continue
        const from = pos + 1 + offset
        const to = from + child.nodeSize
        const runs = found.get(mark.attrs.id) ?? found.set(mark.attrs.id, []).get(mark.attrs.id)!
        const last = runs[runs.length - 1]
        if (last && last.line === pos + 1 && last.to === from) last.to = to
        else runs.push({ id: mark.attrs.id, from, to, text: String(mark.attrs.margin ?? ""), line: pos + 1 })
      }
    })
    return false
  })
  return found
}

/**
 * The word at `pos` in its line, else the next one on that line, else the one before: the place a note's words were
 * taken from, or a click beside a line found. Null where the line holds no word, or takes no marks (code).
 */
export function wordAround(doc: PMNode, pos: number, type: MarkType): { from: number; to: number } | null {
  const $at = doc.resolve(Math.min(Math.max(pos, 0), doc.content.size))
  const line = $at.parent
  if (!line.isTextblock || !line.type.allowsMarkType(type)) return null
  const start = $at.start()
  // One letter a place: a picture or a name inside the line is one place, read as a letter no word holds.
  const text = line.textBetween(0, line.content.size, undefined, "￼")
  const words = [...text.matchAll(/[^\s￼]+/g)].map((one) => ({ from: start + one.index!, to: start + one.index! + one[0].length }))
  const offset = $at.pos
  // A word the marks of which shut others out (inline code) cannot take a note.
  const open = words.filter((one) => doc.rangeHasMark(one.from, one.to, type) || canMark(doc, one.from, one.to, type))
  return open.find((one) => one.to > offset) ?? open[open.length - 1] ?? null
}

const canMark = (doc: PMNode, from: number, to: number, type: MarkType): boolean => {
  let ok = true
  doc.nodesBetween(from, to, (node) => {
    if (node.isText && node.marks.some((one) => one.type.excludes(type))) ok = false
  })
  return ok
}

/** The note's mark taken off its words. */
export function untie(tr: Transaction, id: string): void {
  const marks: { from: number; to: number; mark: Mark }[] = []
  tr.doc.descendants((node, pos) => {
    if (!node.isText) return true
    const mark = node.marks.find((one) => one.type.name === WORD_MARK && one.attrs.id === id)
    if (mark) marks.push({ from: pos, to: pos + node.nodeSize, mark })
    return false
  })
  for (const one of marks) tr.removeMark(one.from, one.to, one.mark)
}

/** A note's words given to a block itself (code, or a line with no word left), under any note it has. */
function toBlock(tr: Transaction, pos: number, text: string): void {
  const $at = tr.doc.resolve(pos)
  for (let depth = $at.depth; depth >= 1; depth -= 1) {
    const node = $at.node(depth)
    if (!("margin" in node.attrs)) continue
    const has = String(node.attrs.margin ?? "")
    if (!has.includes(text)) tr.setNodeAttribute($at.before(depth), "margin", [has, text].filter(Boolean).join("\n"))
    return
  }
}

/**
 * Notes are never lost or doubled by editing. After any change that took or brought in words:
 * - a note whose words are gone while their line stands (the word deleted, a line made code) goes to the word at that
 *   place, else the next on the line, else the one before; on a line with no word, or code, to the line's block itself;
 * - a note whose line was deleted whole goes with it (⌘Z brings both back);
 * - a note's words copied (a paste, a block duplicated) give the copy a note of its own; its words split by ↵ inside
 *   them keep the note on the first half alone.
 */
export function tiedKept(trs: readonly Transaction[], before: EditorState, after: EditorState, tr: Transaction = after.tr): Transaction | null {
  const type = after.schema.marks[WORD_MARK]
  if (!type) return null
  // Typing takes nothing and brings in no note: only a change that takes words, or brings in a slice holding a note.
  const brings = (step: unknown): boolean => {
    const slice = (step as { slice?: { content: { descendants: (f: (n: PMNode) => boolean | void) => void } } }).slice
    let has = false
    slice?.content.descendants((node) => void (node.marks.some((one) => one.type === type) && (has = true)))
    return has
  }
  const risky = trs.some((tr) => tr.steps.some((step) => {
    const span = step as unknown as { from?: number; to?: number }
    return (span.from != null && span.to != null && span.from < span.to) || brings(step)
  }))
  if (!risky) return null
  const was = notesIn(before.doc)
  const now = notesIn(after.doc)
  if (!was.size && !now.size) return null
  const map = (pos: number, assoc: number): { pos: number; deleted: boolean } => {
    let deleted = false
    for (const one of trs) {
      const r = one.mapping.mapResult(pos, assoc)
      deleted ||= r.deleted
      pos = r.pos
    }
    return { pos, deleted }
  }
  // Lost: its words gone.
  for (const [id, runs] of was) {
    if (now.has(id)) continue
    const run = runs[0]
    const line = before.doc.resolve(run.from)
    // The line itself gone, every word of it: the note goes with it.
    if (map(line.start(), 1).deleted && map(line.end(), -1).deleted) continue
    const at = map(run.from, 1).pos
    const word = wordAround(tr.doc, at, type)
    if (word) tr.addMark(word.from, word.to, type.create({ id, margin: run.text }))
    else toBlock(tr, at, run.text)
  }
  // Doubled: the same note on words in two places.
  for (const [id, runs] of now) {
    const lines = [...new Set(runs.map((one) => one.line))]
    if (lines.length < 2) continue
    const copied = trs.some((one) => one.steps.some(brings))
    // The first place keeps it: where it was, if it was on the page before (a copy pasted above its words), else the first.
    const home = was.has(id) ? map(was.get(id)![0].line, 1).pos : lines[0]
    const keep = lines.includes(home) ? home : lines[0]
    for (const line of lines) {
      if (line === keep) continue
      const mark = type.create({ id: copied ? newNoteId() : id, margin: runs[0].text })
      for (const one of runs.filter((r) => r.line === line)) {
        tr.removeMark(one.from, one.to, type.create({ id, margin: one.text }))
        if (copied) tr.addMark(one.from, one.to, mark)
      }
    }
  }
  return tr.docChanged ? tr : null
}

/**
 * A page as it is read in: a note kept on a block before notes were tied to words goes on to the first word of the
 * block's first line, its words as they were. A block whose first line has no word (a quote opening on a picture),
 * or is code, keeps its note as it is.
 */
export function tiedOnOpen(read: JSONContent): JSONContent {
  const content = read.content?.map(tiedOnOpen)
  const doc = content && content.some((one, at) => one !== read.content![at]) ? { ...read, content } : read
  const note = typeof doc.attrs?.margin === "string" && doc.attrs.margin.trim() ? doc.attrs.margin : null
  if (!note || doc.type === "codeBlock") return doc
  const tied = onFirstWord(doc, note)
  return tied ? { ...tied, attrs: { ...tied.attrs, margin: null } } : doc
}

/** The block with `note` on the first word of its first line, or null where that line has none. */
function onFirstWord(node: JSONContent, note: string): JSONContent | null {
  const kids = node.content ?? []
  if (node.type === "codeBlock") return null
  const isLine = kids.some((one) => one.type === "text") || !kids.some((one) => one.content)
  if (!isLine) {
    const [first, ...rest] = kids
    const done = first ? onFirstWord(first, note) : null
    return done ? { ...node, content: [done, ...rest] } : null
  }
  for (const [at, kid] of kids.entries()) {
    if (kid.type !== "text" || !kid.text) continue
    if (kid.marks?.some((one) => one.type === "code")) return null
    const word = /\S+/.exec(kid.text)
    if (!word) continue
    const mark = { type: WORD_MARK, attrs: { id: newNoteId(), margin: note } }
    const cut = (text: string, marks?: JSONContent["marks"]): JSONContent[] => (text ? [{ ...kid, text, ...(marks ? { marks } : {}) }] : [])
    const pieces = [
      ...cut(kid.text.slice(0, word.index)),
      ...cut(word[0], [...(kid.marks ?? []), mark]),
      ...cut(kid.text.slice(word.index + word[0].length)),
    ]
    return { ...node, content: [...kids.slice(0, at), ...pieces, ...kids.slice(at + 1)] }
  }
  return null
}
