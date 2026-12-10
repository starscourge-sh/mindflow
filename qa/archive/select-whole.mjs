// ⌘A pressed until the whole note is picked, as a person on keys does, held to what the design gives (5cdc9579b,
// lib/grow-selection.ts): each press grows a step (the line's words; each block round the caret whole where that
// picks more, a table's cell and row first; the section under each heading above it, nearest first, up to a top
// heading; then the whole note). So the presses it may take are counted from the note round the caret before the
// first press: a top-level line under one heading takes at most 3 (its words, its section, the note). Every press must
// pick more than the one before: never less, never the same.
//
// Returns { presses, most, whole, grew, steps }: `grew` false names the first press that did not grow in `steps`.

/** The most presses the design gives from the caret now, and where the selection reaches. In the page. */
const read = (sel) => {
  const all = [...document.querySelectorAll(sel)].filter((one) => one.editor)
  const ed = (all.find((one) => one.editor.isFocused) ?? all[0]).editor
  const { doc, selection } = ed.state
  const from = Math.min(...selection.ranges.map((one) => one.$from.pos))
  const to = Math.max(...selection.ranges.map((one) => one.$to.pos))
  const whole = from <= 1 && to >= doc.content.size - 1
  // A heading's rank (a folding heading's too, by its title's level), as extensions/toggle-heading.ts reads it.
  const rank = (node) => (node.type.name === 'heading' ? node.attrs.level : node.type.name === 'details' && node.childCount > 1 ? node.child(1).attrs.level ?? null : null)
  // The sections round child `index` of `parent`: one for each heading above it of a higher rank than the last, to a top heading.
  const sections = (parent, index) => {
    let n = 0
    for (let at = Math.min(index, parent.childCount - 1), top = Infinity; at >= 0 && top > 1; at--) {
      const level = rank(parent.child(at))
      if (level !== null && level < top) (top = level, n++)
    }
    return n
  }
  const $at = doc.resolve(from)
  let most = 1 // the whole note
  most += $at.parent.isTextblock ? 1 : sections($at.parent, $at.index())
  for (let depth = $at.depth; depth > 0; depth--) {
    const node = $at.node(depth)
    const role = node.type.spec.tableRole
    // A line's own block holds the same words as the line (no step of its own); a code block whole is one.
    if (role === 'cell' || role === 'header_cell') most += 2
    else if (role !== 'row' && !(node.isTextblock && !node.type.spec.code)) most += 1
    most += sections($at.node(depth - 1), $at.index(depth - 1))
  }
  return { from, to, whole, most, size: doc.content.size }
}

export async function selectWhole(h, sel) {
  const start = await h.evaluate(read, sel)
  const steps = [`${start.from}-${start.to}`]
  let last = start
  let grew = true
  let presses = 0
  // Capped at the design's count: a press past it is a fault, never pressed.
  while (!last.whole && presses < start.most) {
    await h.keyboard.press('Meta+a')
    presses++
    const now = await h.evaluate(read, sel)
    steps.push(`${now.from}-${now.to}`)
    if (!(now.from <= last.from && now.to >= last.to && (now.from < last.from || now.to > last.to))) grew = false
    last = now
    if (!grew) break
  }
  return { presses, most: start.most, whole: last.whole, grew, steps: `${steps.join(' → ')} of ${last.size}` }
}
