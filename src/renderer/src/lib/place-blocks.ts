import { Fragment, type Node as Block } from "@tiptap/pm/model"
import type { Transaction } from "@tiptap/pm/state"

const LISTS = new Set(["bulletList", "orderedList", "taskList"])

/**
 * Put carried blocks in at `at` whole, as they were: never squeezed into what is there. Let the editor fit them and a
 * quote dropped over a list's first item went inside the list, an empty bullet left above it and the list cut in two;
 * a task let go on a bullet list became a bullet, its box gone; a numbered item, a bullet (editor-stress, 17 Dec).
 * Items join a list of their own kind; into any other they come in a list of their own kind (`source`, the list they
 * were carried from). What a place cannot hold goes just before or after the block it was let go at the edge of, and
 * let go in the middle of a list, the list parts there, cleanly, and it stands between the two.
 */
export function placeBlocks(tr: Transaction, at: number, content: Fragment, source: Block): number {
  let $at = tr.doc.resolve(at)
  if (LISTS.has(source.type.name) && $at.parent.type !== source.type) content = Fragment.from(source.type.create(source.attrs, content))
  // Plain lines let go among a list's items become its items, each its own line, as a person dragging a line into a
  // list means. Anything more (a quote, a code block) would need an empty line made above it, so it stands apart.
  const item = LISTS.has($at.parent.type.name) ? $at.parent.type.contentMatch.defaultType : null
  let plain = !!item
  content.forEach((one) => void (plain &&= one.type.name === "paragraph"))
  if (item && plain) content = Fragment.from(content.content.map((one) => item.create(null, one)))
  while ($at.depth > 0 && !$at.parent.canReplace($at.index(), $at.index(), content)) {
    if ($at.pos === $at.start()) $at = tr.doc.resolve($at.before())
    else if ($at.pos === $at.end()) $at = tr.doc.resolve($at.after())
    else {
      tr.split($at.pos)
      $at = tr.doc.resolve($at.pos + 1)
    }
  }
  tr.insert($at.pos, content)
  return $at.pos
}
