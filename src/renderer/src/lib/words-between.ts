import type { Node as Block } from '@tiptap/pm/model'
import { pieceWords } from '../../../main/blocks.ts'

/**
 * The words between two places in a note, as a person reads them there: a link to a note or a person as its name, a
 * formula in signs, a cited source as its mark (main/blocks.ts `pieceWords`, which says every stored line). The
 * editor's own `textBetween` reads those as nothing, so “@Mary Shelley gives him Milton” was kept, sent, made a task
 * and carried as “gives him Milton” (24 Dec).
 */
const piece = (leaf: Block): string => pieceWords({ type: leaf.type.name, attrs: leaf.attrs }) ?? ''
export const wordsBetween = (doc: Block, from: number, to: number, between = '\n'): string => doc.textBetween(from, to, between, piece)
/** All the words of one block. */
export const blockWords = (block: Block | null | undefined, between = '\n'): string => (block ? wordsBetween(block, 0, block.content.size, between) : '')

/** Where `words` stand in a line, read as above and given back as places inside it: a link before them is one place there, however long its name. */
export function placeIn(line: Block, words: string): { from: number; to: number } | null {
  let text = ''
  const at: { from: number; to: number }[] = []
  line.forEach((node, offset) => {
    const said = node.isText ? node.text! : piece(node)
    for (let i = 0; i < said.length; i++) at.push(node.isText ? { from: offset + i, to: offset + i + 1 } : { from: offset, to: offset + node.nodeSize })
    text += said
  })
  const start = words ? text.indexOf(words) : -1
  return start < 0 ? null : { from: at[start].from, to: at[start + words.length - 1].to }
}
