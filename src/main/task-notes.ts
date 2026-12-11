/**
 * A task's notes, once it is done: whether they hold real writing worth keeping as a note of their own (item 48).
 * A line or two is not asked about; more than that, or any picture or link, is. Pure, shared by main and the app.
 */
type Node = { type?: string; text?: string; marks?: { type?: string }[]; content?: Node[] }

/** More than this many letters, or this many lines with words in them, is writing. */
const LETTERS = 160
const LINES = 3

export function realNotes(notes: unknown): boolean {
  let doc: unknown = notes
  if (typeof notes === 'string') {
    try {
      doc = JSON.parse(notes)
    } catch {
      return notes.trim().length > LETTERS
    }
  }
  let letters = 0
  let lines = 0
  let things = false
  const walk = (node: Node | undefined): void => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'image' || node.type === 'bookmark' || node.type === 'excalidraw' || node.type === 'table') things = true
    if (node.marks?.some((mark) => mark.type === 'link')) things = true
    if (typeof node.text === 'string') letters += node.text.trim().length
    const kids = node.content ?? []
    if ((node.type === 'paragraph' || node.type === 'heading' || node.type === 'listItem') && kids.some((kid) => typeof kid.text === 'string' && kid.text.trim())) lines += 1
    kids.forEach(walk)
  }
  walk(doc as Node)
  return things || letters > LETTERS || (lines >= LINES && letters > 80)
}
