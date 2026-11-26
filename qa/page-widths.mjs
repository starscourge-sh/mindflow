// Every page, one width (the owner, 26 Nov: "noticing an inconsistency in page width"). A person walks the sidebar
// from Home to Settings at a wide window and a narrow one; on every page the header's words, the content's boxes and
// the content's words start on the same three edges of the shared column (.page-column, main.css), and the boxes end
// on the box edge from its right, within 1px. Boxes never sit on the word edge (the owner, 26 Nov: one rule):
//   box edge    column left + --list-edge (12px): a box's or a row's border or fill
//   word edge   column left + --list-ink (20px): the first letter or mark of the content
//   head edge   the header line's first letter or mark, on the word edge
// Only the page in front is measured (a page being left is kept in a place of its own, page-swap.tsx), and only what
// is on screen under its header. The Calendar's grid, the Matrix's four boxes and the Map's canvas run the whole width by design: there only
// the header is checked.
//   QA_DATA=<copy of the seed> QA_ARGS=--sandbox QA_ENTRY=out-x/main/index.js HALIGTREE_QA_AWAY=1 [SHOTS=dir] [REPORT=file.json] node qa/page-widths.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`))

// [name, how to get there, the page's id once in front, what is checked: 'all'; 'beside', a column with its contents or
// side cards beside it (its right edge is theirs); 'head', a body the whole width by design; 'own', Settings' three columns]
const PAGES = [
  ['Home', 'home', 'home', 'all'],
  ['Inbox', 'inbox', 'inbox', 'all'],
  ['Writing', 'articles', 'articles', 'all'],
  ['A folder', 'folder', 'folders', 'all'],
  ['Gems', 'nuggets', 'nuggets', 'all'],
  ['Questions', 'questions', 'questions', 'all'],
  ['Tasks Today', 'today', 'today', 'all'],
  ['A project', 'project', 'project', 'all'],
  ['Urgent and important', 'matrix', 'matrix', 'head'],
  ['Calendar', 'calendar', 'calendar', 'head'],
  ['Journal Day', 'day', 'day', 'all'],
  ['Journal Week', 'weekpage', 'weekpage', 'all'],
  ['Journal Month', 'monthpage', 'monthpage', 'all'],
  ['Review', 'review', 'review', 'all'],
  ['Goals', 'goals', 'goals', 'all'],
  ['Feed', 'feed', 'feed', 'beside'],
  ['Files', 'media', 'media', 'all'],
  ['Sources', 'sources', 'sources', 'all'],
  ['Stats', 'stats', 'stats', 'beside'],
  ['Settings', 'settings', 'settings', 'own'],
  ['Map', 'map', 'map', 'head']
]

const measure = (h) => h.evaluate(() => {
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

const c = await sandbox({ width: 1440, height: 900 })
const h = c.h
const report = []
const projects = await c.v('projects')
const hab = projects.find((one) => one.name === 'The Hab')?.id ?? projects[0]?.id
await h.mouse.move(2, 2)
for (const width of [1440, 900]) {
  await c.size(width, 900)
  for (const [name, how, id, what] of PAGES) {
    if (how === 'folder') { await c.go('articles'); await h.locator('aside [data-side-folder]').first().click() }
    else if (how === 'project') { await c.go('today'); await h.locator(`aside [data-project-row="${hab}"]`).first().click() }
    else await c.go(how)
    // In front, read in, and still for a beat (a page that comes in glides 6px).
    let m = null
    for (let tries = 0; tries < 30; tries++) {
      await h.waitForTimeout(150)
      m = await measure(h)
      if (m?.id === id && m.head !== null) break
    }
    await h.waitForTimeout(500)
    await h.mouse.move(2, 2)
    m = await measure(h)
    if (SHOTS) await h.screenshot({ path: `${SHOTS}/${width}-${name.replace(/\W+/g, '-').toLowerCase()}.png` })
    report.push({ width, name, what, ...m })
    console.log(`LOOK ${width} ${name.padEnd(14)} ${JSON.stringify(m)}`)
    if (m?.id !== id) { check(`${width} ${name}: in front`, false, `front is ${m?.id}`); continue }
    const near = (v, want) => v !== null && Math.abs(v - want) <= 1
    if (what === 'own') { console.log(`  (${name}: its own three columns, the sections, the page and its contents, by design; not checked)`); continue }
    // A tab's pill sits 3px out from the box edge (data-list-tabs); a count, a switch's row or a framed button on it.
    if (m.head === null && id === 'home') console.log('  (Home has no header line)')
    else check(`${width} ${name}: the header starts on the box edge`, m.head !== null && m.head >= m.edge - 4 && m.head <= m.edge + 1, `${m.head} from the column, want ${m.edge - 3} to ${m.edge}`)
    if (what === 'head') { console.log(`  (${name}: its body runs the whole width by design; only its header is checked)`); continue }
    // One rule (the owner, 26 Nov): a box's edge sits on the box edge, never the word edge; only a box inside words that
    // start on the word edge (a link's fill in a line), or the Feed's posts inside the column their pictures start, may
    // start further in. Every box ends on the box edge, the Feed's side cards too; Stats' column stops short by design.
    check(`${width} ${name}: boxes start on the box edge`, m.boxL === null || near(m.boxL, m.edge) || ((near(m.wordL, m.inkAt) || what === 'beside') && m.boxL > m.inkAt + 1), `${m.boxL}, want ${m.edge}`)
    if (id !== 'stats') check(`${width} ${name}: boxes end on the box edge`, m.boxR === null || near(m.boxR, m.edge), `${m.boxR} from the right, want ${m.edge}`)
    // Loose words on the word edge; words inside a box start on it or further in, never out on the box edge.
    check(`${width} ${name}: words start on the word edge, or inside a box`, m.wordL !== null && (near(m.wordL, m.inkAt) || (m.boxL !== null && m.wordL > m.inkAt + 1)), `${m.wordL}, boxes from ${m.boxL}`)
  }
}
if (process.env.REPORT) writeFileSync(process.env.REPORT, JSON.stringify(report, null, 1))
await c.close()
const failed = results.filter((ok) => !ok).length
console.log(`${results.length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
