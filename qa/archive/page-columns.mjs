// The shared page column, measured (qa/page-widths.mjs reads the same three edges):
//   box edge    column left + --list-edge (12px): a box's or a row's border or fill
//   word edge   column left + --list-ink (20px): the first letter or mark of the content
//   head edge   the header line's first letter or mark, on the word edge
// `measureColumns(page)` reads the page in front; `judgeColumns(m, what)` says each rule's pass or fail, `what` being
// 'all', 'beside' (side cards beside the column), 'head' (a body the whole width by design) or 'own' (Settings).
export const measureColumns = (h) => h.evaluate(() => {
  const front = [...document.querySelectorAll('[data-page]')].find((one) => !one.closest('[data-page-held]') && one.getClientRects().length)
  if (!front) return null
  const pane = front.getBoundingClientRect()
  const root = getComputedStyle(document.documentElement)
  const rem = parseFloat(root.fontSize)
  const px = (v) => (v.trim().endsWith('rem') ? parseFloat(v) * rem : parseFloat(v))
  const full = document.documentElement.dataset.width === 'full'
  const colW = full ? pane.width : Math.min(pane.width, px(root.getPropertyValue('--mf-col-page')))
  const colL = pane.left + (pane.width - colW) / 2
  const edge = px(root.getPropertyValue('--list-edge'))
  const inkAt = px(root.getPropertyValue('--list-ink'))
  const bodyBg = getComputedStyle(document.body).backgroundColor
  const clear = (c) => !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c)
  const header = [...front.querySelectorAll('header')].find((one) => one.getClientRects().length && one.getBoundingClientRect().height > 20)
  const top = header ? header.getBoundingClientRect().bottom : pane.top
  const shown = (r) => r.width > 0 && r.height > 0 && r.top < innerHeight - 4 && r.bottom > top + 2 && r.right > pane.left && r.left < pane.right
  const skip = (el) => el.closest('[data-radix-popper-content-wrapper], [data-back-to-top], [role=tooltip], .sr-only, [aria-hidden=true]:not(svg)') || getComputedStyle(el).position === 'fixed'
  // The first and last letter or mark under a box.
  const ink = (box, below, boxes = false) => {
    let l = Infinity
    let r = -Infinity
    const walk = (node) => {
      if (node.nodeType === 3) {
        if (!node.textContent.trim()) return
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const one of range.getClientRects()) if (one.width > 0 && one.height > 0 && one.top < innerHeight - 4 && (!below || one.bottom > top + 2)) { l = Math.min(l, one.left); r = Math.max(r, one.right) }
        return
      }
      if (node.nodeType !== 1) return
      const style = getComputedStyle(node)
      if (style.display === 'none' || style.visibility === 'hidden' || +style.opacity === 0) return
      if (node !== box && (skip(node) || (below && node === header))) return
      // In the header a pill, a switch or a framed button is a mark of its own: it starts where its fill or border does.
      if (boxes && node !== box) {
        const one = node.getBoundingClientRect()
        if (one.width > 0 && one.height > 0 && (node.matches('button, [role=tab], label') || (!clear(style.backgroundColor) && style.backgroundColor !== bodyBg) || (parseFloat(style.borderLeftWidth) > 0 && !clear(style.borderLeftColor)))) { l = Math.min(l, one.left); r = Math.max(r, one.right) }
      }
      // A row's tile (row-shape.ts ROW_TILE, marked data-row-mark) is the row's first mark, on the ink edge by design: it
      // counts where its square starts, not where the small icon inside it does (Projects' rows read 32.5 for that).
      if (!boxes && node.matches('[data-row-mark]')) {
        const one = node.getBoundingClientRect()
        if (one.width > 0 && one.height > 0 && one.top < innerHeight - 4 && (!below || one.bottom > top + 2)) { l = Math.min(l, one.left); r = Math.max(r, one.right) }
        return
      }
      // In the body only letters and pictures count: a fold chevron or a drag grip hangs in the margin by design.
      if (!boxes && node.matches('svg, canvas')) return
      if (node.matches('svg, img, canvas, input, textarea')) {
        const one = node.getBoundingClientRect()
        if (one.width > 0 && one.height > 0 && one.top < innerHeight - 4 && (!below || one.bottom > top + 2)) {
          const pad = node.matches('input, textarea') ? parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth) : 0
          if (!node.matches('canvas, input, textarea') || node.matches('input, textarea')) { l = Math.min(l, one.left + pad); r = Math.max(r, node.matches('input, textarea') ? one.left + pad : one.right) }
        }
        return
      }
      for (const child of node.childNodes) walk(child)
    }
    walk(box)
    return isFinite(l) ? [l, r] : null
  }
  const head = header ? ink(header, false, true) : null
  const words = ink(front, true)
  // Boxes: anything drawn with a fill or a border of its own, at least a card wide, under the header.
  let bl = Infinity
  let br = -Infinity
  let widest = 0
  for (const el of front.querySelectorAll('*')) {
    if (header?.contains(el) || skip(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width < 160 || r.height < 16 || !shown(r)) continue
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden' || +style.opacity === 0) continue
    const bordered = parseFloat(style.borderLeftWidth) > 0 && !clear(style.borderLeftColor) && parseFloat(style.borderTopWidth) > 0
    const filled = !clear(style.backgroundColor) && style.backgroundColor !== bodyBg
    if (!bordered && !filled) continue
    bl = Math.min(bl, r.left)
    br = Math.max(br, r.right)
    widest = Math.max(widest, r.width)
  }
  const at = (v) => (v === null || !isFinite(v) ? null : Math.round((v - colL) * 2) / 2)
  const atR = (v) => (v === null || !isFinite(v) ? null : Math.round((colL + colW - v) * 2) / 2)
  const col = [...front.querySelectorAll('.page-column:not(header)')].find((one) => one.getClientRects().length && one.getBoundingClientRect().height > 10)?.getBoundingClientRect()
  return {
    id: front.dataset.page,
    pane: [Math.round(pane.left), Math.round(pane.right)],
    shared: [Math.round(colL), Math.round(colL + colW)],
    column: col ? [Math.round(col.left), Math.round(col.right)] : null,
    edge, inkAt,
    // Each from the shared column's left (the right one from its right): what the checks read.
    head: at(head?.[0] ?? null),
    boxL: at(bl), boxR: atR(br),
    wordL: at(words?.[0] ?? null), wordR: atR(words?.[1] ?? null),
    full: widest > colW + 2
  }
})


/** How a page's column is judged, by the page's id: its body runs the whole width, side cards beside it, or its own. */
export const columnKind = (id) => ({ matrix: 'head', calendar: 'head', map: 'head', feed: 'beside', stats: 'beside', settings: 'own' })[id] ?? 'all'

export function judgeColumns(m, what) {
  const out = []
  const rule = (name, ok, detail) => out.push({ name, ok: !!ok, detail })
  if (!m || what === 'own') return out
  const near = (v, want) => v !== null && Math.abs(v - want) <= 1
  // A page with its tabs in the dock at the page's foot starts its header with right-hand controls: its left side is empty,
  // so there is no first mark of its own to hold to the edge. (Its content is judged by the rules below.)
  const leftEmpty = m.head !== null && m.head > m.edge + 40
  if (!(m.head === null && m.id === 'home') && !leftEmpty) rule('the header starts on the box edge', m.head !== null && m.head >= m.edge - 4 && m.head <= m.edge + 1, `${m.head} from the column, want ${m.edge - 3} to ${m.edge}`)
  if (what === 'head') return out
  // One rule (the owner, 26 Nov): a box's edge sits on the box edge, never the word edge; only a box inside words that
  // start on the word edge (a link's fill in a line), or the Feed's posts inside the column their pictures start, may
  // start further in. Every box ends on the box edge, the Feed's side cards too; Stats' column stops short by design.
  rule('boxes start on the box edge', m.boxL === null || near(m.boxL, m.edge) || ((near(m.wordL, m.inkAt) || what === 'beside') && m.boxL > m.inkAt + 1), `${m.boxL}, want ${m.edge}`)
  if (m.id !== 'stats') rule('boxes end on the box edge', m.boxR === null || near(m.boxR, m.edge), `${m.boxR} from the right, want ${m.edge}`)
  // Loose words on the word edge; words inside a box start on it or further in, never out on the box edge.
  rule('words start on the word edge, or inside a box', m.wordL !== null && (near(m.wordL, m.inkAt) || (m.boxL !== null && m.wordL > m.inkAt + 1)), `${m.wordL}, boxes from ${m.boxL}`)
  return out
}
