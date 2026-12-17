import { Fragment, type Node as Block } from "@tiptap/pm/model"
import type { Transaction } from "@tiptap/pm/state"
import { canSplit } from "@tiptap/pm/transform"

const LISTS = new Set(["bulletList", "orderedList", "taskList"])

/**
 * Put carried blocks in at `at` whole, as they were: never squeezed into what is there. Let the editor fit them and a
 * quote dropped over a list's first item went inside the list, an empty bullet left above it and the list cut in two;
 * a task let go on a bullet list became a bullet, its box gone; a numbered item, a bullet (editor-stress, 17 Dec).
 * Items join a list of their own kind; into any other they come in a list of their own kind (`source`, the list they
 * were carried from). What a place cannot hold goes just before or after the block it was let go at the edge of, and
 * let go in the middle of a list, the list parts there, cleanly, and it stands between the two: a line stays a line, as
 * every block keeps its kind wherever it is carried.
 */
/**
 * A new list round items carried out of `list`: its kind and look, never what belongs to that one list (its margin note,
 * its id). Copied whole, the list's note was worn by both lists, drawn twice, one of them off the page (the owner, 17 Dec,
 * a bullet carried into a side by side).
 */
export const listAround = (list: Block, items: Fragment): Block =>
  list.type.create({ ...list.attrs, ...("margin" in list.attrs ? { margin: null } : {}), ...("blockId" in list.attrs ? { blockId: null } : {}) }, items)

export function placeBlocks(tr: Transaction, at: number, content: Fragment, source: Block): number {
  let $at = tr.doc.resolve(at)
  if (LISTS.has(source.type.name) && $at.parent.type !== source.type) content = Fragment.from(listAround(source, content))
  while ($at.depth > 0 && !$at.parent.canReplace($at.index(), $at.index(), content)) {
    if ($at.pos === $at.start()) $at = tr.doc.resolve($at.before())
    else if ($at.pos === $at.end()) $at = tr.doc.resolve($at.after())
    else if (canSplit(tr.doc, $at.pos)) {
      tr.split($at.pos)
      $at = tr.doc.resolve($at.pos + 1)
    } else {
      // What cannot be parted (a toggle, between its title and its body): into the part that follows, at its start, when
      // that holds it; else just after the whole. Split regardless, the toggle broke and the window stopped on “Invalid
      // content for node details” (break-drag, 18 Dec).
      const next = $at.nodeAfter
      $at = tr.doc.resolve(next && !next.isLeaf && next.canReplace(0, 0, content) ? $at.pos + 1 : $at.after())
    }
  }
  tr.insert($at.pos, content)
  return $at.pos
}
