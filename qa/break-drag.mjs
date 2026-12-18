// Breaking the drag: every kind of block in a note carried by its grip, judged in the MIDDLE of the carry, not only
// where it lands. The owner, 17-18 Dec: "break the system i mean break the system", "suspicious that that is all you
// found", and what they found in daily use: "dragging to create columns being rejected", "margin notes overlapping with
// content as soon as i create a column layout", and a picture dragged inside a note showing text over text, the drop
// line through words and the see-through picture (Studio/research/picture-drag-16dec/owner-1..8.jpg). Our checks only
// looked at the end state; the owner sees the middle.
//
// One note, built through the screen as editor-stress builds it (Writing's "New", "/" for every block, a picture
// pasted, a formula by "/Math", a margin note by ⌥⌘M), in a 1440×900 window. Then each block kind (heading, plain
// line, line with a margin note, bullet, nested bullet, numbered item, task, quote, callout, code, table, toggle, the
// line inside the toggle, each column of the row by its own grip, the picture, the formula) is carried by its grip
// with real mouse moves: down, thirty small moves, up. Five points along the way are read twice (as the pointer gets
// there, in motion, and once the page has settled) and photographed. Every carry is checked for:
//   mid-drag  what is in hand is see-through at the one strength (carry.tsx SEE, about 0.7) and keeps its size (taken by its body, a picture is its real size); no words
//             drawn over other words; the drop line and the room cross no words; nothing on the page moved except to
//             open the one room where it will land
//   offered   the drop place is where a person would expect it (the gap aimed at; a beside-drop on the left or right
//             third of a block makes columns; into a toggle, callout, quote or column lands inside it). A refusal says
//             what the app showed instead.
//   let go    it lands where the line showed, gliding there; no words over words, no margin note over words, every
//             margin note still on its own line, nothing scrolls sideways; the window runs and no page error came
//   undo      ⌘Z puts the note back exactly (one press), ⇧⌘Z puts the drop back
// Parts, each its own launch (QA_ONLY), each slice capped at QA_BUDGET seconds (200) after the note is built:
//   drag-gaps    every kind to the very top, the very bottom, and the gap above and below another block (the other
//                block rotates so every block is a target); the picture also taken by its own body
//   drag-beside  every kind to the right third and the left third of another block (a plain line, the line with a
//                margin note, the picture, the table, a column of the row: a third column, a heading, ...)
//   drag-into    a plain line, the margin-noted line, the task and the picture into the toggle, the callout, the quote
//                and the left column, then out of each again to the top
//   drag-off     every kind: Esc mid-drag; and in turn off the page into the right margin and back, onto the sidebar
//                and back, and let go over the sidebar
//   drag-vim     Vim keys turned on in Settings (through the screen), then a short set of the above
// QA_SLICE=k/n runs every n-th carry from the k-th, so a part fits its budget. A slice cut short by its budget says so
// in a FAIL line: "did not finish" is never a pass.
//   qa/run-one.sh out-x break-drag QA_ONLY=drag-gaps QA_SLICE=1/3 QA_SHOTS=/tmp/break-drag
// Pictures: every sample as <part>-<n>-<carry>-<i>.jpg, every failure as FAIL-<part>-<n>-<carry>-<what>.jpg, in QA_SHOTS.
// Seams, each a stand-in for something outside the app: the picture comes in by a paste event carrying its bytes
// (qa/pasteboard.mjs), and the note is opened again by the main window's own "open this note" message (home:open).
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { reachGrip } from './grip-lib.mjs'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const ONLY = (process.env.QA_ONLY ?? 'drag-gaps').split(',')
const [SLICE_K, SLICE_N] = (process.env.QA_SLICE ?? '1/1').split('/').map(Number)
const BUDGET = Number(process.env.QA_BUDGET ?? 200) * 1000
const SHOTS = process.env.QA_SHOTS ?? null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const started = Date.now()
const c = await sandbox({ width: 1440, height: 900 })
const { h } = c
h.setDefaultTimeout(6000)
const wait = (ms) => h.waitForTimeout(ms)
const frame = () => h.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
const type = (words) => h.keyboard.type(words, { delay: 8 })
const slug = (s) => String(s).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70)
const ED = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const TITLE = 'Drag break walk'
const OTHER = 'Why Rome fell'

// --- reading the note (copied from editor-stress: ids the app makes for itself left out)
const snap = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  return ed ? JSON.stringify(ed.editor.state.doc.toJSON(), (key, value) => (key === 'blockId' || key === 'cutout' ? undefined : value)) : 'NO EDITOR'
}, ED)
const diff = (a, b) => {
  if (a === b) return null
  if (a === 'NO EDITOR' || b === 'NO EDITOR') return `the note's editor is gone (${a === 'NO EDITOR' ? 'before' : 'after'})`
  const A = JSON.parse(a).content ?? [], B = JSON.parse(b).content ?? []
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const x = JSON.stringify(A[i] ?? null), y = JSON.stringify(B[i] ?? null)
    if (x === y) continue
    let k = 0
    while (k < x.length && x[k] === y[k]) k++
    return `blocks ${A.length} → ${B.length}; block ${i} was …${x.slice(Math.max(0, k - 30), k + 60)} now …${y.slice(Math.max(0, k - 30), k + 60)}`
  }
  return 'differs'
}
const outline = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  const out = []
  ed?.editor.state.doc.forEach((node) => { const kids = []; node.forEach((one) => kids.push(`${one.type.name}:${one.textContent.slice(0, 12)}`)); out.push(`${node.type.name}[${kids.join(',')}]`) })
  return out.join(' ')
}, ED).catch(() => 'none')
const stopped = () => h.evaluate(() => document.querySelector('[data-broken]')?.textContent?.slice(0, 200) ?? '').catch(() => 'the window is gone')
const newErrors = (from) => c.errors.slice(from).filter((one) => /PAGEERROR|tiptap error|editor view is not available/i.test(one))
const stillOpen = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], .tiptap-slash-menu, .tiptap-block-menu, [data-search-sheet]')]
  .filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 4 && one.getAttribute('data-state') !== 'closed').length)
const putAway = async () => { for (let i = 0; i < 4 && (await stillOpen()); i++) { await h.keyboard.press('Escape'); await wait(120) } }

/** A place on the note's last line, as a person clicks it; a line after the last block when it is not an empty one. */
const nextLine = async () => {
  const at = await h.evaluate((ED) => {
    const view = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.view
    const last = view.state.doc.lastChild
    const start = view.state.doc.content.size - last.nodeSize
    view.nodeDOM(start)?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
    const empty = last.type.name === 'paragraph' && last.content.size === 0
    const r = view.coordsAtPos(empty ? start + 1 : start + last.nodeSize - 1)
    return { x: r.left + (empty ? 4 : 1), y: (r.top + r.bottom) / 2, empty }
  }, ED)
  await frame()
  await h.mouse.click(at.x, at.y); await frame()
  if (!at.empty) { await h.keyboard.press('Meta+ArrowRight'); await h.keyboard.press('Enter'); await wait(60) }
}
/** Back into the note's words without changing them: a click on its last line. */
const intoNote = async () => {
  await putAway()
  const at = await h.evaluate((ED) => {
    const view = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor.view
    if (!view) return null
    const last = view.state.doc.lastChild
    const start = view.state.doc.content.size - last.nodeSize
    view.nodeDOM(start)?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
    const r = view.coordsAtPos(Math.min(view.state.doc.content.size, start + 1))
    return { x: r.left + 4, y: (r.top + r.bottom) / 2 }
  }, ED)
  if (at) { await frame(); await h.mouse.click(at.x, at.y); await frame() }
}
/** The keys go to the note: a click into it only when they would not. */
const keysInNote = async () => {
  const inside = await h.evaluate((ED) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()); return !!ed && ed.contains(document.activeElement) }, ED)
  if (!inside) await intoNote()
}

// --- opening and building the note (editor-stress build(), with a formula added)
let noteId = null, otherId = null
const openIt = async (id, words) => {
  await c.send('article', id)
  await h.waitForFunction(([ED, words]) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor?.state.doc.textContent.includes(words), [ED, words], { timeout: 8000 })
  await frame()
}
const writing = async () => { await h.locator('nav, aside').getByText('Writing', { exact: true }).first().click(); await wait(500) }
const newPage = async (title) => {
  await writing()
  await h.getByRole('button', { name: /^New( page)?$/ }).last().click(); await wait(800)
  await type(title); await h.keyboard.press('Enter'); await wait(250)
  return h.evaluate(() => [...document.querySelectorAll('[data-open]')].find((one) => one.checkVisibility() && one.querySelector('.tiptap'))?.getAttribute('data-open'))
}
const slash = async (name) => { await type(`/${name}`); await wait(300); await h.keyboard.press('Enter'); await wait(300) }
/** A "/" command by its exact title in the menu, clicked as a person picks it. */
const slashExact = async (name) => {
  await type(`/${name}`); await wait(400)
  const item = h.locator('.tiptap-slash-menu button, .tiptap-slash-menu [role="option"]').filter({ has: h.locator('.tiptap-slash-menu-title', { hasText: new RegExp(`^${name}$`) }) }).first()
  if (await item.count()) await item.click(); else await h.keyboard.press('Enter')
  await wait(400)
}
const caretOnEmptyLine = () => h.evaluate((ED) => { const s = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.selection; return s.empty && s.$from.parent.isTextblock && s.$from.parent.content.size === 0 }, ED)

async function build() {
  otherId = await newPage(OTHER)
  await type('Decline came from within.'); await wait(400)
  noteId = await newPage(TITLE)
  await slash('Heading 2'); await type('Heading words'); await nextLine()
  await slash('Text'); await type('Paragraph words with a margin note.'); await nextLine()
  await slash('Bulleted list'); await type('Bullet words'); await h.keyboard.press('Enter'); await h.keyboard.press('Tab'); await type('Nested words'); await nextLine()
  await slash('Numbered list'); await type('Numbered words'); await h.keyboard.press('Enter'); await type('Second numbered'); await nextLine()
  await slash('Checklist'); await type('Task words'); await nextLine()
  await slash('Quote'); await type('Quote words worth keeping.'); await nextLine()
  await slash('Callout'); await type('Callout words to read.'); await nextLine()
  await slash('Code'); await type('code_words(one, two)'); await nextLine()
  await slash('Table'); await type('Table words'); await h.keyboard.press('Tab'); await type('Year'); await nextLine()
  await slash('Divider'); await nextLine()
  await slash('Toggle'); await type('Toggle words'); await h.keyboard.press('Enter'); await type('Inside toggle words'); await nextLine()
  await slash('Columns'); await type('Left column words'); await wait(200)
  await h.locator(`${ED} .mf-columns-row > .mf-column`).nth(1).click(); await wait(150); await type('Right column words'); await nextLine()
  await paste(h, { files: [{ name: 'Screenshot.jpg', type: 'image/jpeg', bytes: [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))] }] })
  await h.waitForFunction((ED) => { let src = ''; [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor.state.doc.descendants((node) => { if (node.type.name === 'image') src = String(node.attrs.src ?? '') }); return src.startsWith('haligtree://') }, ED, { timeout: 8000 }).catch(() => {})
  await nextLine()
  await type('Link words https://example.org/drag '); await wait(150); await nextLine()
  // A formula as a person makes one: "/Math", its LaTeX asked for, Return.
  await slashExact('Math'); await type('E = mc^2'); await h.keyboard.press('Enter'); await wait(500)
  if (!(await caretOnEmptyLine())) await nextLine()
  await type('Plain words to move.'); await wait(200)
  // The margin note on the line, by its key, as a power user adds one.
  await ensure()
  const line = await locate({ words: 'Paragraph words' }, true)
  await h.mouse.click(line.words.x + 30, line.words.y); await frame()
  await h.keyboard.press('Meta+Alt+m'); await wait(500)
  const field = h.locator(`${ED} [data-margin-note] .mf-margin-text`).first()
  if (await field.count() && !(await h.evaluate(() => !!document.activeElement?.closest('[data-margin-note]')))) await field.click()
  await type('Margin words'); await h.keyboard.press('Enter'); await wait(300)
  await putAway()
  const kinds = await h.evaluate((ED) => { const seen = new Set(); [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc.descendants((node) => void seen.add(node.type.name)); return [...seen] }, ED)
  const want = ['heading', 'paragraph', 'bulletList', 'orderedList', 'taskList', 'blockquote', 'callout', 'codeBlock', 'table', 'horizontalRule', 'details', 'columns', 'image', 'blockMath']
  const missing = want.filter((one) => !kinds.includes(one))
  console.log('MADE', await outline())
  check('the note built through the screen holds every kind of block, a formula and a margin note among them', missing.length === 0 && (await margins()).length === 1, `missing: ${missing.join(', ') || 'none'}; margin notes ${JSON.stringify(await margins())}`)
}

// --- the page's own readings, kept in the window (put there again before each carry: idempotent)
function installer() {
  const edEl = (ED) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  const box = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height })
  /** Where a block stands. spec: {words}, {kind}, {words, column} (the column holding the words), {edge: 'first'|'last'}. */
  const resolve = (ED, spec) => {
    const ed = edEl(ED)
    if (!ed) return null
    const view = ed.editor.view, doc = view.state.doc
    let pos = -1, text = false
    if (spec.edge) pos = spec.edge === 'first' ? 0 : doc.content.size - doc.lastChild.nodeSize
    else doc.descendants((node, p) => {
      if (pos >= 0) return false
      // Read a line whole: a margin note tied to a word splits its text in pieces, and "Paragraph words" in two was found
      // in neither (round 9, 18 Dec: "no the line with a margin note in the note").
      if (spec.words && node.isTextblock && node.textContent.includes(spec.words)) { pos = p + 1 + node.textContent.indexOf(spec.words); text = true }
      else if (!spec.words && node.type.name === spec.kind) pos = p
      return pos < 0
    })
    if (pos < 0) return null
    const $p = doc.resolve(pos)
    const up = (d) => (d >= 1 ? $p.node(d).type.name : 'doc')
    const chain = []
    for (let d = 1; d <= $p.depth; d++) chain.push(up(d))
    if (!text) chain.push(doc.nodeAt(pos)?.type.name)
    let ownPos = pos
    if (text) {
      let d = $p.depth
      if (spec.column && $p.depth > 1 && [...Array($p.depth).keys()].some((k) => up(k + 1) === 'column')) while (d > 0 && up(d) !== 'column') d--
      else if (['listItem', 'taskItem', 'blockquote', 'callout', 'details'].includes(up(d - 1))) d--
      else if (['tableCell', 'tableHeader'].includes(up(d - 1))) while (d > 0 && up(d) !== 'table') d--
      ownPos = $p.before(d)
    }
    let col = -1, row = -1
    for (let d = $p.depth; d >= 1; d--) { if (up(d) === 'column' && col < 0) col = $p.before(d); if (up(d) === 'columns' && row < 0) row = $p.before(d) }
    const besidePos = spec.column ? ownPos : col >= 0 ? col : $p.depth ? $p.before(1) : pos
    return { view, ed, pos, text, $p, chain, ownPos, besidePos, row, index: $p.index(0) }
  }
  window.__bd = {
    locate(ED, spec, scroll) {
      const at = resolve(ED, spec)
      if (!at) return null
      const { view, ed } = at
      const own = view.nodeDOM(at.ownPos)
      const el = own?.nodeType === 1 ? own : own?.parentElement
      if (!el) return null
      if (scroll) el.scrollIntoView({ block: 'center', behavior: 'instant' })
      const r = el.getBoundingClientRect()
      const b = view.nodeDOM(at.besidePos)
      const br = (b?.nodeType === 1 ? b : b?.parentElement ?? el).getBoundingClientRect()
      const w = at.text ? view.coordsAtPos(at.pos + 1) : null
      const img = el.matches('img') ? el : el.querySelector('img')
      // How far what stands after it rises once it is taken away: the next thing drawn after it, at its own level or,
      // last in what holds it, after that.
      let after = null
      for (let at = el; at && at !== ed && !after; at = at.parentElement) after = at.nextElementSibling
      return {
        span: after ? Math.max(0, after.getBoundingClientRect().top - r.top) : 0,
        // The room it has where it stands: what holds the picture's block, inside its padding.
        img: img ? { wide: img.offsetWidth, tall: img.offsetHeight, room: (() => { const held = (img.closest('[data-node-view-wrapper], figure') ?? img).parentElement; const cs = getComputedStyle(held); return Math.round(held.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) })() } : null,
        chain: at.chain, index: at.index, row: at.row, edTop: ed.getBoundingClientRect().top, edLeft: ed.getBoundingClientRect().left, edRight: ed.getBoundingClientRect().right,
        own: box(r), beside: box(br), words: w ? { x: w.left + 6, y: (w.top + w.bottom) / 2 } : { x: r.left + r.width / 2, y: r.top + Math.min(12, r.height / 2) },
      }
    },
    /** The two blocks stand next to each other, `first` straight before `then`: a drop between them is no move. */
    adjacent(ED, first, then) {
      const a = resolve(ED, first), b = resolve(ED, then)
      if (!a || !b) return false
      const na = a.view.state.doc.nodeAt(a.ownPos)
      return !!na && a.ownPos + na.nodeSize === b.ownPos
    },
    /** What the person sees, read at once. */
    state(ED) {
      const ed = edEl(ED)
      if (!ed) return { gone: true }
      const view = ed.editor.view, doc = view.state.doc
      const E = ed.getBoundingClientRect()
      // The note's blocks, and each column's, by kind and words: the carried one (left at home, out of sight) left out.
      const units = []
      const seen = {}
      const push = (node, pos) => {
        const el = view.nodeDOM(pos)
        if (!(el instanceof HTMLElement) || !el.getClientRects().length || el.closest('[data-carried]')) return
        const key = `${node.type.name}|${node.textContent.slice(0, 24)}`
        seen[key] = (seen[key] ?? 0) + 1
        const r = el.getBoundingClientRect()
        units.push({ key: `${key}#${seen[key]}`, top: r.top - E.top, left: r.left - E.left })
      }
      doc.forEach((node, off) => { if (node.type.name === 'columns') node.forEach((col, co) => col.forEach((kid, ko) => push(kid, off + 1 + co + 1 + ko))); else push(node, off) })
      // Every line of words drawn, as boxes: a formula's screen-reader copy, clipped words and what is out of sight left out.
      const rects = []
      const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(), i = 0; n && i < 4000; n = walker.nextNode(), i++) {
        const el = n.parentElement
        if (!n.textContent.trim() || el.closest('.katex-mathml, [data-margin-note]') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        let clipped = false
        for (let e = el; e && e !== ed; e = e.parentElement) { const st = getComputedStyle(e); if (st.clip === 'rect(0px, 0px, 0px, 0px)' || (st.overflow === 'hidden' && e.getBoundingClientRect().width <= 1)) { clipped = true; break } }
        if (clipped) continue
        const range = document.createRange(); range.selectNodeContents(n)
        for (const r of range.getClientRects()) if (r.width > 2 && r.height > 4) rects.push({ r: box(r), n, words: n.textContent.trim().slice(0, 20) })
      }
      const meets = (a, b, w = 3, hh = 3) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > w && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > hh
      const over = []
      for (let i = 0; i < rects.length && over.length < 6; i++) for (let j = i + 1; j < rects.length && over.length < 6; j++) {
        const a = rects[i], b = rects[j]
        if (a.n === b.n) continue
        if (meets(a.r, b.r) && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > Math.min(a.r.height, b.r.height) * 0.45) over.push(`“${a.words}” on “${b.words}”`)
      }
      const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && Number(getComputedStyle(el).opacity) > 0.3 && el.getBoundingClientRect().height + el.getBoundingClientRect().width > 2
      const lines = [...document.querySelectorAll('[data-drop-line]')].filter(shown).map((el) => ({ ...box(el.getBoundingClientRect()), how: el.getAttribute('data-drop-line') }))
      const room = [...document.querySelectorAll('[data-drop-room]')].filter((el) => shown(el) && el.getBoundingClientRect().height > 2).map((el) => box(el.getBoundingClientRect()))[0] ?? null
      const struck = []
      for (const one of [...lines, ...(room ? [{ ...room, how: 'room' }] : [])]) for (const { r, words } of rects) if (meets(one, r, 4, 0.5)) struck.push(`${one.how === 'room' ? 'the room' : `the line (${one.how})`} over “${words}”`)
      // What is in hand: the carried card, or a picture taken by its body as itself.
      const opacity = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o }
      const alpha = (color) => { const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)/); if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1); const rgba = color.match(/rgba\(([^)]+)\)/); if (rgba) return Number(rgba[1].split(',')[3]); return color === 'transparent' ? 0 : 1 }
      // The card is put in the page's body by carry.tsx CardAt (a portal), not inside block-carry's own layer.
      const card = document.querySelector('[data-block-card]')
      const pic = document.querySelector('[data-carried-picture]')
      const handEl = card ?? pic
      const hand = handEl ? {
        ...box(handEl.getBoundingClientRect()), kind: card ? 'card' : 'picture', opacity: opacity((card ? card.querySelector('[data-card-face]') : pic?.querySelector('img')) ?? handEl), fill: card ? alpha(getComputedStyle(card.querySelector('[data-card-face]') ?? card).backgroundColor) : 1,
        title: card?.querySelector('.private-text')?.textContent ?? '', img: pic ? { wide: pic.querySelector('img')?.offsetWidth ?? 0, tall: pic.querySelector('img')?.offsetHeight ?? 0, src: pic.querySelector('img')?.getAttribute('src') ?? '' } : null,
      } : null
      const label = document.querySelector('[data-drag-label]')
      // Margin notes over words (editor-stress marginOverWords).
      const notes = [...ed.querySelectorAll('[data-margin-note] .mf-margin-text')].filter((one) => one.checkVisibility({ opacityProperty: true }) && one.getBoundingClientRect().width > 2)
      const noteOver = []
      for (const note of notes) { const m = note.getBoundingClientRect(); for (const { r, words } of rects) if (meets(m, r, 2, 2)) noteOver.push(`“${note.textContent.trim().slice(0, 16)}” over “${words}”`) }
      const pane = ed.closest('[data-open]')
      // Vim's mode pill under the page (components/count/word-count.tsx): never on words (the owner's pictures, 16 Dec).
      const pill = ed.closest('[data-document]')?.querySelector('.tiptap-word-count')
      const pillOver = pill && pill.checkVisibility({ opacityProperty: true }) && pill.textContent.trim() ? rects.filter(({ r }) => meets(pill.getBoundingClientRect(), r, 1, 1)).map(({ words }) => `Vim's “${pill.textContent.trim()}” over “${words}”`).slice(0, 2) : []
      return {
        pillOver,
        edTop: E.top, edLeft: E.left, edRight: E.right, units, over, lines, room, struck: [...new Set(struck)].slice(0, 4), hand,
        label: label ? { words: label.textContent.trim(), refused: label.hasAttribute('data-refused') } : null,
        refused: document.documentElement.hasAttribute('data-drag-refused'), carrying: document.documentElement.hasAttribute('data-block-carry'),
        landing: document.documentElement.hasAttribute('data-block-landing'), left: ed.querySelectorAll('[data-carried]').length,
        noteOver: [...new Set(noteOver)].slice(0, 3), sideways: pane && pane.scrollWidth > pane.clientWidth + 2 ? `the note's pane scrolls sideways (${pane.scrollWidth} > ${pane.clientWidth})` : '',
        view: (() => { let s = ed.parentElement; while (s && !(/(auto|scroll)/.test(getComputedStyle(s).overflowY) && s.scrollHeight > s.clientHeight + 1)) s = s.parentElement; const r = s ? s.getBoundingClientRect() : { top: 0, bottom: innerHeight }; return { top: Math.max(0, r.top), bottom: Math.min(innerHeight, r.bottom) } })(),
        sidebar: (() => { const s = [...document.querySelectorAll('aside, nav')].filter((one) => one.checkVisibility() && one.getBoundingClientRect().width > 80 && one.getBoundingClientRect().right <= E.left).map((one) => box(one.getBoundingClientRect()))[0]; return s ?? null })(),
      }
    },
    /** From now for 900 ms, every element inside the note that an animation moved. */
    watchGlide() {
      const got = (window.__glided = [])
      const from = (window.__glideFrom = new Map())
      const t0 = performance.now()
      const tick = () => {
        for (const a of document.getAnimations()) {
          const t = a.effect?.target
          if (!(t instanceof Element) || !t.closest('[data-open]') || got.includes(t)) continue
          got.push(t)
          const first = a.effect.getKeyframes()[0]?.translate
          if (first) from.set(t, String(first))
        }
        if (performance.now() - t0 < 900) requestAnimationFrame(tick)
      }
      tick()
    },
    /** Where the landed block set off from, on screen: its box now moved back by its glide's first step. */
    glideStart(ED, spec) {
      const at = resolve(ED, spec)
      const own = at?.view.nodeDOM(at.ownPos)
      const el = own?.nodeType === 1 ? own : own?.parentElement
      if (!el) return null
      for (const [t, step] of window.__glideFrom ?? []) {
        if (!(t === el || t.contains(el))) continue
        const [dx, dy = '0'] = step.trim().split(/\s+/).map((one) => parseFloat(one))
        const r = t.getBoundingClientRect()
        return { left: r.left + dx, top: r.top + Number(dy) }
      }
      return null
    },
    glided(ED, spec) {
      const at = resolve(ED, spec)
      const own = at?.view.nodeDOM(at.ownPos)
      const el = own?.nodeType === 1 ? own : own?.parentElement
      return !!el && (window.__glided ?? []).some((t) => t === el || t.contains(el) || el.contains(t))
    },
  }
}
const ensure = () => h.evaluate(installer)
const locate = (spec, scroll = false) => h.evaluate(([ED, spec, scroll]) => window.__bd.locate(ED, spec, scroll), [ED, spec, scroll])
const state = () => h.evaluate((ED) => window.__bd.state(ED), ED)
const adjacent = (a, b) => h.evaluate(([ED, a, b]) => window.__bd.adjacent(ED, a, b), [ED, a, b])
/**
 * Until the page rests at this point, at most 1200 ms: nothing inside the note sliding (the blocks making way are moved
 * by carry.tsx's motion values, which write a transform each frame and show as no animation, so their transforms are
 * read twice a frame apart), and the room, the line and what is in hand all there. The room and its line wait for the
 * blocks to make way and then fade in (carry.tsx roomWait: "A room's band and line wait until the pieces have made way,
 * so the line is never drawn across one still moving"); read in that wait they are see-through, so a read then found
 * the blocks moved and no room open.
 */
const settle = () => h.evaluate(() => new Promise((done) => {
  const t0 = performance.now()
  let was = ''
  const busy = () => document.getAnimations().some((a) => {
    const t = a.effect?.target
    // A blinking caret or a loop never ends: only what ends is waited for.
    return a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity && t instanceof Element && (t.closest('[data-open]') || t.matches('[data-drop-room], [data-drop-line], [data-carried-card], [data-carried-picture], [data-drag-label]') || t.closest('[data-carried-card], [data-carried-picture]'))
  })
  const tick = () => {
    const now = [...document.querySelectorAll('[data-carry-piece]')].map((el) => el.style.transform).join('|')
    if ((now === was && !busy()) || performance.now() - t0 > 1200) return done()
    was = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}))
// A note on a whole block (an attribute) or tied to its words (a mark), as notes are now.
const margins = () => h.evaluate((ED) => { const out = []; [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor.state.doc.descendants((node, pos, parent) => { if (node.attrs?.margin) out.push(`${node.textContent.slice(0, 20)} ⇒ ${node.attrs.margin}`); for (const mark of node.marks ?? []) if (mark.attrs?.margin) { const one = `${parent.textContent.slice(0, 20)} ⇒ ${mark.attrs.margin}`; if (!out.includes(one)) out.push(one) } }); return out.sort() }, ED)
const motionOff = () => h.evaluate(() => document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches)
const vimMode = () => h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.getAttribute('data-vim-mode') ?? null, ED)

// --- the blocks, and the places they are carried to
const K = {
  heading: { spec: { words: 'Heading words' }, name: 'the heading' },
  line: { spec: { words: 'Plain words' }, name: 'a plain line' },
  margin: { spec: { words: 'Paragraph words' }, name: 'the line with a margin note' },
  bullet: { spec: { words: 'Bullet words' }, name: 'a bullet' },
  nested: { spec: { words: 'Nested words' }, name: 'the nested bullet' },
  numbered: { spec: { words: 'Numbered words' }, name: 'a numbered item' },
  task: { spec: { words: 'Task words' }, name: 'the task' },
  quote: { spec: { words: 'Quote words' }, name: 'the quote' },
  callout: { spec: { words: 'Callout words' }, name: 'the callout' },
  code: { spec: { words: 'code_words' }, name: 'the code' },
  table: { spec: { words: 'Table words' }, name: 'the table' },
  toggle: { spec: { words: 'Toggle words' }, name: 'the toggle' },
  inToggle: { spec: { words: 'Inside toggle words' }, name: 'the line inside the toggle' },
  leftCol: { spec: { words: 'Left column words', column: true }, by: 'column', name: 'the left column (by its grip)' },
  rightCol: { spec: { words: 'Right column words', column: true }, by: 'column', name: 'the right column (by its grip)' },
  picture: { spec: { kind: 'image' }, name: 'the picture' },
  math: { spec: { kind: 'blockMath' }, name: 'the formula' },
  divider: { spec: { kind: 'horizontalRule' }, name: 'the divider' },
}
const CARRIED = ['heading', 'line', 'margin', 'bullet', 'nested', 'numbered', 'task', 'quote', 'callout', 'code', 'table', 'toggle', 'inToggle', 'leftCol', 'rightCol', 'picture', 'math']
/** As a place, a column's words are the line in it (a gap is between lines); beside one, the column itself. */
const asPlace = (key) => { const { column, ...spec } = K[key].spec; return spec }
const HOSTS = {
  toggle: { type: 'details', spec: { words: 'Toggle words' }, line: { words: 'Inside toggle words' }, sel: '[data-type="details"]', name: 'the toggle' },
  callout: { type: 'callout', spec: { words: 'Callout words' }, line: { words: 'Callout words' }, sel: '.tiptap-callout', name: 'the callout' },
  quote: { type: 'blockquote', spec: { words: 'Quote words' }, line: { words: 'Quote words' }, sel: 'blockquote', name: 'the quote' },
  column: { type: 'column', spec: { words: 'Left column words', column: true }, line: { words: 'Left column words' }, where: 'below', name: 'the left column' },
}

/**
 * A toggle's, a callout's or a quote's own box, and `inner`: where the words of its lines start (its title's, for a
 * closed toggle). From the screen, round its inner line's words.
 */
async function hostBox(key) {
  const host = HOSTS[key]
  // Found from its inner line's words, else its own: a closed toggle hides its inner line, whose place then names no
  // part of the toggle (drag-into's "the title of the toggle, closed" found no place, 18 Dec).
  for (const spec of [host.line, host.spec]) {
    const b = await locate(spec, true)
    if (!b) continue
    const box = await h.evaluate(([x, y, sel]) => {
      const el = document.elementFromPoint(x, y)?.closest(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      const toggle = el.matches('[data-type="details"]')
      const open = !toggle || el.classList.contains('is-open')
      // A callout is drawn by its own view (components/callout/callout-view.tsx): its words start at its body, past its icon.
      const first = toggle ? el.querySelector(open ? '[data-type="detailsContent"] > *' : 'summary') : el.querySelector(':scope > .tiptap-callout-body') ?? el.firstElementChild
      const inner = first?.getBoundingClientRect().left ?? r.left + 24
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, inner, open, edTop: el.closest('.ProseMirror').getBoundingClientRect().top }
    }, [b.words.x, b.words.y, host.sel])
    if (box) return box
  }
  return null
}

/**
 * Where the pointer goes for a goal, from the note's top (rel) so the note may scroll under it: the gap just above or
 * below a block (its top or foot, a few px in, as editor-stress aims), the right third of a block or its left band (10px into its words: block-carry.tsx keeps the left to 20px, as a carry from the grip drifts into the words on its way down), or inside a host.
 */
async function aimOf(goal) {
  if (goal.type === 'gap' && goal.outside) {
    // At the left, just under a host's foot, as a person drops a line under a callout: outside it.
    const box = await hostBox(goal.outside)
    return box && { x: box.left + 6, rel: box.bottom + 2 - box.edTop }
  }
  if (goal.type === 'leave') {
    // Its own host's foot, moved left out past the host's edge (the grip already sits left of its words: block-carry.tsx wants a move of 12px left of the lift, or a way back from in).
    const box = await hostBox(goal.host)
    return box && { x: box.left - 4, rel: box.bottom - 3 - box.edTop }
  }
  if (goal.type === 'shut') {
    // A closed toggle's title, its middle, past its words' start.
    const box = await hostBox(goal.host)
    return box && { x: box.inner + 40, rel: (box.top + box.bottom) / 2 - box.edTop }
  }
  if (goal.type === 'gap' || goal.type === 'out') {
    // The very top is above the first block, the very bottom under the last: those goals name no block of their own.
    const of = goal.type === 'out' || goal.where === 'top' ? { edge: 'first' } : goal.where === 'bottom' ? { edge: 'last' } : goal.of
    const b = await locate(of)
    if (!b) return null
    const tall = b.own.height
    const above = goal.where === 'above' || goal.where === 'top' || goal.type === 'out'
    return { x: b.own.left + Math.min(40, b.own.width / 3), rel: (above ? b.own.top + Math.min(6, tall / 4) : b.own.bottom - Math.min(6, tall / 4)) - b.edTop }
  }
  if (goal.type === 'beside') {
    const b = await locate(goal.of)
    if (!b) return null
    return { x: goal.side === 'right' ? b.beside.left + b.beside.width * 5 / 6 : b.beside.left + 10, rel: b.beside.top + Math.min(10, b.beside.height / 2) - b.edTop }
  }
  if (goal.type === 'into' && goal.host !== 'column') {
    // As a Notion user does it: the host's foot, under its last line, held right of where its words start.
    const box = await hostBox(goal.host)
    return box && { x: box.inner + 40, rel: box.bottom - 3 - box.edTop }
  }
  if (goal.type === 'into') {
    const b = await locate(HOSTS.column.line)
    if (!b) return null
    // Under the column's line, still inside it.
    return { x: b.own.left + Math.min(40, b.own.width / 3), rel: b.own.bottom - Math.min(4, b.own.height / 4) - b.edTop }
  }
  return null
}

// --- one carry
let n = 0
const save = (name, buf) => { if (SHOTS && buf) writeFileSync(`${SHOTS}/${name}`, buf) }
/**
 * Carries `kind` toward `goal` and checks it the hard way. via: 'margin' | 'sidebar' (off the page there and back),
 * 'esc' (Esc at 60% of the way), 'sidebar-drop' (let go over the sidebar). keep: leave the drop in place (into, then out).
 * Returns whether it landed.
 */
async function carry(part, kind, goal, { via = null, keep = false, extra = '' } = {}) {
  const what = K[kind]
  const by = what.by ?? (goal.byBody ? 'body' : 'grip')
  const goalSays = goal.type === 'gap' ? (goal.where === 'top' ? 'the very top of the note' : goal.where === 'bottom' ? 'the very bottom of the note' : goal.outside ? `just under ${HOSTS[goal.outside].name}, at the left` : `the gap ${goal.where} ${goal.ofName}`)
    : goal.type === 'beside' ? `the ${goal.side === 'right' ? 'right third' : 'left edge'} of ${goal.ofName}` : goal.type === 'into' ? `into ${HOSTS[goal.host].name}` : goal.type === 'shut' ? `the title of ${HOSTS[goal.host].name}, closed`
    : goal.type === 'leave' ? `the foot of ${HOSTS[goal.host].name} that holds it, left of its words` : `out of ${HOSTS[goal.host].name}, to the top`
  const how = via === 'esc' ? `${what.name} carried toward ${goalSays}, Esc on the way` : via === 'sidebar-drop' ? `${what.name} carried onto the sidebar and let go there`
    : via ? `${what.name} carried off the page (${via === 'margin' ? 'into the right margin' : 'onto the sidebar'}) and back to ${goalSays}` : `${what.name} carried${by === 'body' ? ' by its own body' : ''} to ${goalSays}`
  const L = `${part}: ${how}${extra}`
  const id = `${part}-${String(++n).padStart(3, '0')}-${slug(`${kind}-${goal.type}-${goal.where ?? goal.side ?? goal.host ?? ''}-${goal.ofKey ?? ''}-${via ?? ''}`)}`
  const errorsAt = c.errors.length
  const fail = (check, buf) => { save(`FAIL-${id}-${slug(check)}.jpg`, buf) }
  await ensure()
  await putAway()
  const before = await snap()
  const marked = await margins()
  // Where it goes first, from the note's top (so the note may scroll under it): finding a host's box scrolls the host
  // into sight. Read after the block's own place, that scroll left the pointer aimed where the block had been: over the
  // table, the divider or a nested bullet, so the grip went to those (drag-into, 18 Dec: 7 of 7 failed pick-ups).
  const aim = await aimOf(goal)
  if (!aim) return void check(`${L}: could be carried`, false, `no place for ${goalSays} (outline: ${await outline()})`)
  // Carried from where it rests: its block brought into sight, as a person scrolls to it, and read where it now stands.
  const from = await locate(what.spec, true)
  if (!from) return void check(`${L}: could be carried`, false, `no ${what.name} in the note (outline: ${await outline()})`)
  await frame()
  const rest = await state()
  const restAt = Object.fromEntries(rest.units.map((one) => [one.key, one]))
  const sourceAt = await locate(what.spec)
  const source = sourceAt.own
  let at = null
  let carryError = null
  // --- picked up
  try {
    let gx, gy
    if (by === 'column') {
      // Into the column's words, then straight up to its grip in a dozen steps (it must stay there on the way).
      await h.mouse.move(from.words.x, from.words.y, { steps: 3 })
      if (!(await h.waitForFunction(() => { const g = document.querySelector('.mf-column-grip'); return !!g && !g.hidden && g.getBoundingClientRect().height > 0 }, null, { timeout: 3000 }).then(() => true, () => false))) throw new Error('no grip showed over the column')
      const g = await h.locator('.mf-column-grip').boundingBox()
      gx = g.x + g.width / 2; gy = g.y + g.height / 2
      await h.mouse.move(gx, gy, { steps: 12 })
    } else if (by === 'body') {
      gx = from.own.left + from.own.width / 2; gy = from.own.top + 30
      await h.mouse.move(gx, gy, { steps: 3 })
    } else {
      const point = from.words
      await h.mouse.move(point.x + 20, point.y, { steps: 3 })
      // Where it settles beside its block, never mid-glide (qa/grip-lib.mjs says why).
      const g = await reachGrip(h, { top: from.own.top - 12, bottom: Math.min(from.own.bottom, from.own.top + 60) + 40 }, { from: { x: point.x + 20, y: point.y } })
      gx = g.x; gy = g.y
    }
    await wait(80)
    await h.mouse.down()
    for (const d of [3, 6, 9]) await h.mouse.move(gx + d, gy + d / 2)
    await wait(120)
    if (!(await h.evaluate(() => document.documentElement.hasAttribute('data-block-carry')))) { await h.mouse.up(); throw new Error('it did not lift: no carry began after the press and 9 px of moving') }
    // The block meant, not its neighbour: a grip still standing by the line above (a picture under a column's words)
    // lifted that line, and the carry was judged as the picture's (drag-into, 18 Dec).
    const card = by === 'grip' ? await h.evaluate(() => { const c = document.querySelector('[data-block-card]'); return c && { title: c.querySelector('.private-text')?.textContent ?? '', img: !!c.querySelector('img') } }) : null
    if (card && (what.spec.words ? !card.title.includes(what.spec.words.slice(0, 8)) : what.spec.kind === 'image' && !card.img)) {
      await h.keyboard.press('Escape'); await h.mouse.up(); await wait(400)
      throw new Error(`the grip lifted another block: the card says “${card.title.slice(0, 40)}”`)
    }
    at = { x: gx + 9, y: gy + 4.5 }
  } catch (error) {
    await putAway()
    const buf = await h.screenshot({ type: 'jpeg', quality: 60 }).catch(() => null)
    save(`FAIL-${id}-not-picked-up.jpg`, buf)
    return void check(`${L}: picked up`, false, error.message.split('\n')[0])
  }

  // --- the way there, read at five points
  const samples = []
  const view = () => state().then((s) => s.view)
  /** The aim, on screen now: the note may have scrolled under the hand. */
  const live = async () => { const s = await locate({ edge: 'first' }); return { x: aim.x, y: s.edTop + aim.rel } }
  const sample = async (i, note = '') => {
    const quick = await state()
    let quickBuf = null
    if (quick.over.length || quick.struck.length) quickBuf = await h.screenshot({ type: 'jpeg', quality: 60 }).catch(() => null)
    await settle()
    const s = await state()
    const buf = await h.screenshot({ type: 'jpeg', quality: 60 }).catch(() => null)
    save(`${id}-${i}.jpg`, buf)
    samples.push({ i, quick, quickBuf, s, buf, note })
    return s
  }
  const walk = async (to, moves, sampleEvery, first) => {
    // Out of sight, the hand holds on while two fingers scroll the note (cap 8 turns), as on a trackpad.
    if (to.rel !== undefined) for (let turn = 0; turn < 8; turn++) {
      const t = await live(), v = await view()
      if (t.y > v.top + 70 && t.y < v.bottom - 70) break
      await h.mouse.wheel(0, Math.round(t.y - (v.top + v.bottom) / 2)); await wait(350)
    }
    const start = { ...at }
    const target = to.rel !== undefined ? await live() : to
    for (let k = 1; k <= moves; k++) {
      at = { x: start.x + ((target.x - start.x) * k) / moves, y: start.y + ((target.y - start.y) * k) / moves }
      await h.mouse.move(at.x, at.y)
      await wait(12)
      if (k % sampleEvery === 0) await sample(first + k / sampleEvery - 1)
    }
  }
  let offState = null
  let escaped = false
  /**
   * Held a moment where it will land, as a person does before letting go. A column carried out of its row is offered a
   * place only once the pointer has rested there (block-carry.tsx aimOf: "Out of the row, a place is offered only once
   * the pointer has rested on it (carry.tsx DWELL, as pages and tasks wait)", DWELL 550 ms), so it is held longer.
   */
  const holdThere = async () => {
    await wait(by === 'column' ? 750 : 300)
    samples[samples.length - 1] = { ...samples.at(-1), s: await (settle().then(state)) }
  }
  try {
    if (via === 'margin' || via === 'sidebar' || via === 'sidebar-drop') {
      const s = await state()
      const off = via === 'margin' ? { x: Math.min(s.edRight + 140, 1440 - 20), y: (s.view.top + s.view.bottom) / 2 } : s.sidebar ? { x: s.sidebar.left + s.sidebar.width / 2, y: (s.view.top + s.view.bottom) / 2 } : { x: 60, y: 450 }
      await walk(off, 12, 6, 1)
      await wait(300)
      offState = samples.at(-1)
      if (via !== 'sidebar-drop') { await walk({ rel: aim.rel }, 18, 6, 3); await holdThere() }
      else { await walk({ x: off.x, y: off.y + 40 }, 18, 6, 3) }
    } else if (via === 'esc') {
      // 18 of 30 moves, Esc with the button still down, then the hand goes on a little and lets go.
      const target = await (async () => { for (let turn = 0; turn < 8; turn++) { const t = await live(), v = await view(); if (t.y > v.top + 70 && t.y < v.bottom - 70) return t; await h.mouse.wheel(0, Math.round(t.y - (v.top + v.bottom) / 2)); await wait(350) } return live() })()
      const start = { ...at }
      for (let k = 1; k <= 18; k++) { at = { x: start.x + ((target.x - start.x) * k) / 30, y: start.y + ((target.y - start.y) * k) / 30 }; await h.mouse.move(at.x, at.y); await wait(12); if (k % 6 === 0) await sample(k / 6) }
      await h.keyboard.press('Escape'); escaped = true
      for (let k = 19; k <= 30; k++) { at = { x: start.x + ((target.x - start.x) * k) / 30, y: start.y + ((target.y - start.y) * k) / 30 }; await h.mouse.move(at.x, at.y); await wait(12); if (k % 6 === 0) await sample(k / 6, 'after Esc') }
    } else {
      await walk({ rel: aim.rel }, 30, 6, 1)
      await holdThere()
    }
  } catch (error) {
    carryError = error.message.split('\n')[0]
    fail('could not carry it the whole way')
  }
  const hold = samples.at(-1)?.s ?? (await state())
  if (carryError) check(`${L}: carried the whole way`, false, carryError)

  // --- mid-drag checks, over every sample before an Esc
  const carried = samples.filter((one) => !one.note)
  const handBad = [], overBad = [], struckBad = [], moveBad = []
  const sizes = []
  const columnish = by === 'column' || !!from.chain.includes('column') || ['leftCol', 'rightCol'].includes(goal.ofKey) || goal.host === 'column'
  for (const { i, quick, quickBuf, s, buf } of carried) {
    const hand = s.hand
    if (!hand) handBad.push(`point ${i}: nothing in hand`)
    else {
      // See-through enough that the line and the words under it read (the owner, 18 Dec), never fainter: one strength, a solid fill.
      if (Math.abs(hand.opacity - 0.7) > 0.06 || hand.fill < 0.95) handBad.push(`point ${i}: not at the carry's one strength (opacity ${hand.opacity.toFixed(2)}, fill ${hand.fill.toFixed(2)})`)
      const real = sourceAt.img ?? { wide: Math.round(source.width), tall: Math.round(source.height) }
      if (hand.kind === 'picture' && hand.img && (Math.abs(hand.img.wide - real.wide) > 2 || Math.abs(hand.img.tall - real.tall) > 2)) handBad.push(`point ${i}: the picture in hand is ${hand.img.wide}×${hand.img.tall}, it stands ${real.wide}×${real.tall} in the note`)
      if (hand.kind === 'card' && hand.width > source.width + 2) handBad.push(`point ${i}: the card (${Math.round(hand.width)} px) is wider than the block it came from (${Math.round(source.width)} px)`)
      if (hand.kind === 'card' && what.spec.words && !hand.title.includes(what.spec.words.slice(0, 8))) handBad.push(`point ${i}: the card says “${hand.title.slice(0, 40)}”, not the block taken (“${what.spec.words}”)`)
      sizes.push([Math.round(hand.width), Math.round(hand.height)])
      if (buf && handBad.length && handBad.at(-1).startsWith(`point ${i}`)) fail(`in hand at point ${i}`, buf)
    }
    const over = [...new Set([...quick.over, ...s.over])].filter((one) => !baseOver.has(one))
    if (over.length) { overBad.push(`point ${i}${quick.over.some((one) => !baseOver.has(one)) ? ' (in motion)' : ''}: ${over.slice(0, 2).join('; ')}`); fail(`words over words at point ${i}`, quickBuf ?? buf) }
    // In motion only the line is held to it: the room fades in once the blocks have made way (carry.tsx roomWait).
    const struck = [...new Set([...quick.struck.filter((one) => !one.startsWith('the room')), ...s.struck])]
    if (struck.length) { struckBad.push(`point ${i}: ${struck.slice(0, 2).join('; ')}`); fail(`drop line through words at point ${i}`, quickBuf ?? buf) }
    // Nothing moved but to open the one room: every block home, or all that moved moved by one amount, straight down or up.
    const moved = s.units.map((one) => ({ key: one.key, dx: one.left - (restAt[one.key]?.left ?? one.left), dy: one.top - (restAt[one.key]?.top ?? one.top) })).filter((one) => Math.abs(one.dx) > 1.5 || Math.abs(one.dy) > 1.5)
    const sideways = moved.filter((one) => Math.abs(one.dx) > 10)
    const down = moved.filter((one) => Math.abs(one.dy) > 1.5)
    const amounts = []
    for (const one of down) if (!amounts.some((a) => Math.abs(a - one.dy) <= 3)) amounts.push(one.dy)
    const bad = sideways.length ? `${sideways.slice(0, 2).map((one) => `${one.key.split('#')[0]} slid ${Math.round(one.dx)} px sideways`).join('; ')}`
      : !s.room && down.length ? `no room is open, yet ${down.slice(0, 3).map((one) => `${one.key.split('#')[0]} moved ${Math.round(one.dy)} px`).join('; ')}`
      : amounts.length > (columnish ? 2 : 1) ? `blocks moved by ${amounts.map(Math.round).join(', ')} px: ${down.slice(0, 3).map((one) => `${one.key.split('#')[0]} ${Math.round(one.dy)}`).join('; ')}` : ''
    if (bad) { moveBad.push(`point ${i}: ${bad}`); fail(`page moved at point ${i}`, buf) }
  }
  if (sizes.length > 1 && sizes.some(([w, hh]) => Math.abs(w - sizes[0][0]) > 2 || Math.abs(hh - sizes[0][1]) > 2)) handBad.push(`it changed size in the hand: ${sizes.map(([w, hh]) => `${w}×${hh}`).join(', ')}`)
  check(`${L}, mid-drag: what is in hand is see-through at the carry's one strength, the block taken, and keeps its size${by === 'body' ? ' (the picture at its real size)' : ''}`, carried.length > 0 && !handBad.length, handBad.slice(0, 3).join(' || '))
  check(`${L}, mid-drag: no words drawn over other words, in motion or at rest`, !overBad.length, overBad.slice(0, 3).join(' || '))
  check(`${L}, mid-drag: the drop line and the room cross no words`, !struckBad.length, struckBad.slice(0, 3).join(' || '))
  check(`${L}, mid-drag: nothing on the page moved except to open the room where it will land`, !moveBad.length, moveBad.slice(0, 3).join(' || '))

  // --- what was offered
  const showed = (s) => JSON.stringify({ label: s.label, refused: s.refused, lines: s.lines.map((one) => `${one.how}@${Math.round(one.left)},${Math.round(one.top)} ${Math.round(one.width)}×${Math.round(one.height)}`), room: s.room && `${Math.round(s.room.left)},${Math.round(s.room.top)} ${Math.round(s.room.width)}×${Math.round(s.room.height)}`, carrying: s.carrying })
  if (offState) {
    const s = offState.s
    const homeAll = s.units.every((one) => !restAt[one.key] || (Math.abs(one.top - restAt[one.key].top) <= 1.5 && Math.abs(one.left - restAt[one.key].left) <= 1.5))
    const ok = !s.room && !s.lines.length && homeAll
    if (!ok) fail('offered a place while off the page', offState.buf)
    check(`${L}: while off the page no place in the note is offered and every block is at home`, ok, showed(s))
  }
  if (via === 'esc') {
    const after = samples.filter((one) => one.note).at(-1)?.s ?? hold
    const ok = !after.hand && !after.room && !after.lines.length && !after.carrying
    if (!ok) fail('still carried after Esc', samples.at(-1)?.buf)
    check(`${L}: Esc mid-drag ends the carry at once (nothing in hand, no line, no room) while the button is still down`, ok, showed(after))
  } else if (via !== 'sidebar-drop') {
    let ok = false, says = ''
    const ind = hold.room ?? hold.lines.find((one) => !String(one.how).startsWith('beside')) ?? null
    if (goal.outside || goal.type === 'leave') {
      // Under the host, outside it: a line starting left of where its words start, at its foot.
      const box = await hostBox(goal.outside ?? goal.host)
      ok = !!ind && !!box && !hold.refused && ind.left < box.inner - 2 && ind.top >= box.bottom - 8 && ind.top <= box.bottom + 40
      says = `a line under ${HOSTS[goal.outside ?? goal.host].name} (foot ${box ? Math.round(box.bottom) : '?'}), starting left of its words (${box ? Math.round(box.inner) : '?'}); showed ${showed(hold)}`
    } else if (goal.type === 'shut') {
      // The whole closed toggle lit, as Notion tints it.
      ok = !hold.refused && (await h.evaluate(() => !!document.querySelector('[data-type="details"][data-drop-hot]')?.textContent?.includes('Toggle words')))
      says = ok ? '' : `the closed toggle was not lit; showed ${showed(hold)}`
    } else if (goal.type === 'gap' || goal.type === 'out') {
      const of = goal.type === 'out' || goal.where === 'top' ? { edge: 'first' } : goal.where === 'bottom' ? { edge: 'last' } : goal.of
      const x = await locate(of)
      const above = goal.type === 'out' || goal.where === 'above' || goal.where === 'top'
      ok = !!ind && !!x && !hold.refused && (above ? ind.bottom <= x.own.top + 8 && ind.bottom >= x.own.top - 48 : ind.top >= x.own.bottom - 8 && ind.top <= x.own.bottom + 48)
      says = `the place ${above ? 'above' : 'below'} the block at ${x ? Math.round(above ? x.own.top : x.own.bottom) : '?'}; showed ${showed(hold)}`
    } else if (goal.type === 'beside' && goal.holder) {
      // Over the title of the toggle that holds it, it is home: no column beside its own holder, no line between the
      // title and the body (block-carry.tsx runOf: a toggle's title is no place to land before or after).
      ok = !hold.lines.length && !hold.room
      says = ok ? '' : `offered a place over its own toggle's title: ${showed(hold)}`
    } else if (goal.type === 'beside') {
      ok = hold.lines.some((one) => one.how === `beside:${goal.side}`) && !hold.refused
      says = ok ? '' : `refused: no upright line on the ${goal.side} of it; the app showed ${showed(hold)}`
    } else if (goal.type === 'into') {
      const boxed = goal.host === 'column' ? null : await hostBox(goal.host)
      const host = boxed ? { own: boxed } : await locate(HOSTS[goal.host].spec)
      // Inside it, across and down, its line starting where the host's words start (Notion's indent), not at its edge. A line under a host's last line is inside it too, though a few px under its box: a
      // column is as tall as its lines, and its line goes under the last one (block-carry.tsx cellOf: "a thin line
      // between the two lines it falls between, or under the last one").
      const line = !hold.room && !!ind
      ok = (!boxed || !ind || ind.left >= boxed.inner - 8) && !!ind && !!host && !hold.refused && ind.left >= host.own.left - 1 && ind.left + ind.width <= host.own.right + 1
        && ind.top > host.own.top + 2 && ind.top < host.own.bottom + (line ? 6 : -2)
      says = `inside ${HOSTS[goal.host].name} (${host ? `${Math.round(host.own.top)}-${Math.round(host.own.bottom)}` : '?'}); the app showed ${showed(hold)}`
    }
    if (!ok) fail('drop not offered where expected', samples.at(-1)?.buf)
    check(`${L}: the drop is offered where a person would expect it`, ok, says)
  }

  // --- let go
  await ensure()
  await h.evaluate(() => window.__bd.watchGlide())
  const indAt = (() => { const ind = hold.room ?? hold.lines[0] ?? null; return ind ? { top: ind.top - hold.edTop } : null })()
  // The card in the hand as it is let go: the block sets off from there (block-carry.tsx standing, "The carried card,
  // where the pointer let it go").
  const cardAt = await h.evaluate(() => { const r = document.querySelector('[data-block-card]')?.getBoundingClientRect(); return r ? { left: r.left, top: r.top } : null })
  await h.mouse.up()
  await h.waitForFunction(() => !document.documentElement.hasAttribute('data-block-carry') && !document.documentElement.hasAttribute('data-block-landing'), null, { timeout: 2500 }).catch(() => {})
  await settle(); await wait(150)
  const after = await state()
  const afterBuf = await h.screenshot({ type: 'jpeg', quality: 60 }).catch(() => null)
  save(`${id}-let-go.jpg`, afterBuf)
  const now = await snap()
  const changed = !!diff(before, now)
  const problems = []
  if (via === 'esc' || via === 'sidebar-drop') {
    // Put back: the note as it was, nothing left on the page, the block home.
    const home = await locate(what.spec)
    if (changed) problems.push(`the note changed: ${diff(before, now)}`)
    if (after.hand || after.room || after.lines.length || after.carrying || after.left) problems.push(`left on the page: ${showed(after)}, carried marks ${after.left}`)
    if (home && Math.abs(home.own.top - home.edTop - (source.top - from.edTop)) > 2) problems.push(`not back home: its top ${Math.round(home.own.top - home.edTop)}, it rested at ${Math.round(source.top - from.edTop)}`)
    if (problems.length) fail('not put back', afterBuf)
    check(`${L}: put back where it was, the note unchanged, nothing left on the page`, !problems.length, problems.join(' || '))
  } else {
    const landed = await locate(what.spec)
    if (goal.holder) { if (changed) problems.push(`let go over its own toggle's title, the note changed: ${diff(before, now)}`) }
    else if (!changed) problems.push(`nothing moved: the note is as it was (the app showed ${showed(hold)})`)
    else if (!landed) problems.push('it is gone from the note')
    else if (goal.type === 'beside') {
      const target = await locate(goal.of)
      const same = landed.row >= 0 && target && landed.row === target.row
      const sideOk = target && (goal.side === 'right' ? landed.beside.left > target.beside.left : landed.beside.left < target.beside.left)
      if (!same || !sideOk) problems.push(`no columns made beside it: it stands in ${landed.chain.join(' › ')} (row ${landed.row}), the block in ${target?.chain.join(' › ')} (row ${target?.row}); ${goal.side} side ${sideOk ? 'right' : 'wrong'}`)
    } else if (goal.type === 'into') {
      if (!landed.chain.includes(HOSTS[goal.host].type)) problems.push(`not inside ${HOSTS[goal.host].name}: it stands in ${landed.chain.join(' › ')}`)
    } else if (goal.type === 'shut') {
      // In it, and the toggle opened to show it: never gone out of sight with nothing said.
      const box = await hostBox(goal.host)
      if (!landed.chain.includes('details')) problems.push(`not inside the toggle: it stands in ${landed.chain.join(' › ')}`)
      if (!box?.open) problems.push('the toggle stayed closed: what was let go on it went out of sight')
    } else {
      if ((goal.type === 'leave' || goal.outside) && landed.chain.includes(HOSTS[goal.host ?? goal.outside].type)) problems.push(`inside ${HOSTS[goal.host ?? goal.outside].name}: ${landed.chain.join(' › ')}`)
      if (goal.type === 'out' && landed.chain.includes(HOSTS[goal.host].type)) problems.push(`still inside ${HOSTS[goal.host].name}: ${landed.chain.join(' › ')}`)
      // A thin line alone (into a toggle, a callout or a quote, among a column's lines, a column out of its row, a picture
      // in hand as itself) is drawn with nothing making way (block-carry.tsx point), so its own place is still open
      // under the hand: letting go closes it, and a line below that place lands higher by as much. A room closes the
      // place while carried, so its band is where it lands as it stands.
      const shut = !hold.room && indAt && sourceAt.own.top - sourceAt.edTop < indAt.top ? sourceAt.span : 0
      const want = indAt ? indAt.top - shut : 0
      if (indAt && Math.abs(landed.own.top - landed.edTop - want) > 24) problems.push(`it landed at ${Math.round(landed.own.top - landed.edTop)}, the line showed ${Math.round(indAt.top)}${shut ? `, ${Math.round(want)} once its own place ${Math.round(shut)} px over it closed` : ''} (from the note's top)`)
      if (!indAt) problems.push('no line or room showed where it would land')
    }
    // A picture keeps its size wherever it lands outside a column (owner-8: small in a tall empty panel). One that
    // filled its room fills the new one: a page-wide picture in a toggle or a callout is as wide as their inside, and
    // carried out it is page-wide again. Any other keeps its width, no wider than the room.
    const filled = sourceAt.img && Math.abs(sourceAt.img.wide - sourceAt.img.room) <= 2
    const keeps = landed?.img && sourceAt.img ? (filled ? landed.img.room : Math.min(sourceAt.img.wide, landed.img.room)) : 0
    if (changed && landed?.img && sourceAt.img && !landed.chain.includes('column') && !sourceAt.chain.includes('column') && Math.abs(landed.img.wide - keeps) > 2) problems.push(`the picture landed ${landed.img.wide} px wide, it was ${sourceAt.img.wide} px`)
    if (changed && landed && !(await motionOff()) && !(await h.evaluate(([ED, spec]) => window.__bd.glided(ED, spec), [ED, what.spec]))) problems.push('it did not glide: no animation ran on it as it landed')
    // It sets off from the card it was in, never from a box of its own round the pointer (What the Pictures Check 39).
    const setOff = changed && landed && cardAt && !(await motionOff()) ? await h.evaluate(([ED, spec]) => window.__bd.glideStart(ED, spec), [ED, what.spec]) : null
    if (setOff && (Math.abs(setOff.left - cardAt.left) > 4 || Math.abs(setOff.top - cardAt.top) > 4)) problems.push(`it set off from ${Math.round(setOff.left)},${Math.round(setOff.top)}, not from the card in the hand at ${Math.round(cardAt.left)},${Math.round(cardAt.top)}`)
    if (problems.length) fail('landing', afterBuf)
    check(`${L}, let go: it lands where the line showed, gliding there`, !problems.length, problems.join(' || '))
  }
  const look = []
  const over = after.over.filter((one) => !baseOver.has(one))
  if (over.length) look.push(`words over words: ${over.slice(0, 2).join('; ')}`)
  if (after.noteOver.length) look.push(`a margin note over words: ${after.noteOver.join('; ')}`)
  const kept = await margins()
  if (JSON.stringify(kept) !== JSON.stringify(marked)) look.push(`margin notes not kept with their lines: ${JSON.stringify(marked)} → ${JSON.stringify(kept)}`)
  if (after.sideways) look.push(after.sideways)
  if (after.pillOver.length) look.push(after.pillOver.join('; '))
  // Nothing of the carry left: no band where it was or was aimed, no line, nothing in hand (owner-8: a tall empty band).
  if (after.hand || after.room || after.lines.length || after.carrying || after.left) look.push(`the carry left something on the page: ${showed(after)}, carried marks ${after.left}`)
  if (look.length) fail('after the drop', afterBuf)
  check(`${L}, let go: no words over words, no margin note or Vim pill over words, margin notes kept with their own lines, nothing left of the carry, nothing scrolls sideways`, !look.length, look.join(' || '))
  const broke = await stopped()
  const errors = newErrors(errorsAt)
  check(`${L}, let go: the window still runs, no page error`, !broke && !errors.length, [broke, ...errors.slice(0, 2)].filter(Boolean).join(' / ').slice(0, 400))
  if (broke) throw new Error(`the window stopped: ${broke}`)

  // --- ⌘Z and ⇧⌘Z
  if (changed && via !== 'esc' && via !== 'sidebar-drop') {
    await keysInNote()
    let presses = 0
    while (presses < 3 && diff(before, await snap())) { await h.keyboard.press('Meta+z'); await wait(150); presses++ }
    const back = diff(before, await snap())
    for (let i = 0; i < presses; i++) { await h.keyboard.press('Meta+Shift+z'); await wait(150) }
    const forward = diff(now, await snap())
    const says = [back && `after ${presses} ⌘Z still: ${back}`, !back && presses > 1 && `it took ${presses} presses of ⌘Z, not one`, forward && `⇧⌘Z did not put the drop back: ${forward}`].filter(Boolean)
    if (says.length) fail('undo', await h.screenshot({ type: 'jpeg', quality: 60 }).catch(() => null))
    check(`${L}: ⌘Z puts the note back exactly in one press, ⇧⌘Z puts the drop back`, !says.length, says.join(' || '))
    if (!keep) await restore(before)
  } else if (changed) await restore(before)
  if (vimOn) {
    const mode = await vimMode()
    check(`${L}: Vim keys still on in the note afterwards`, !!mode, `data-vim-mode ${mode}`)
  }
  return changed
}

/** ⌘Z until the note is as `to`, at most 8: said once when it cannot be, and the walk goes on from the note as it is. */
async function restore(to) {
  await keysInNote()
  for (let i = 0; i < 8 && diff(to, await snap()); i++) { await h.keyboard.press('Meta+z'); await wait(120) }
  const left = diff(to, await snap())
  if (left) { console.log(`NOTE  the note could not be put back for the next carry: ${left}`); base = await snap() }
}

// --- the parts
let base = null
let baseOver = new Set()
let vimOn = false
const rot = (list, i, skip) => { for (let k = 0; k < list.length; k++) { const one = list[(i + k) % list.length]; if (!skip.includes(one)) return one } return list[0] }
const gapTarget = (key) => ({ of: asPlace(key), ofKey: key, ofName: K[key].name })
function plan(part) {
  const out = []
  const TARGETS = ['heading', 'margin', 'bullet', 'nested', 'numbered', 'task', 'quote', 'callout', 'code', 'table', 'divider', 'toggle', 'inToggle', 'leftCol', 'rightCol', 'picture', 'math', 'line']
  if (part === 'drag-gaps') {
    CARRIED.forEach((kind, i) => {
      out.push([kind, { type: 'gap', where: 'top' }])
      out.push([kind, { type: 'gap', where: 'bottom' }])
      out.push([kind, { type: 'gap', where: 'above', ...gapTarget(rot(TARGETS, i + 2, [kind])) }])
      out.push([kind, { type: 'gap', where: 'below', ...gapTarget(rot(TARGETS, i + 7, [kind])) }])
    })
    out.push(['picture', { type: 'gap', where: 'below', byBody: true, ...gapTarget('heading') }])
    out.push(['picture', { type: 'gap', where: 'above', byBody: true, ...gapTarget('code') }])
  }
  if (part === 'drag-beside') {
    const BESIDE = ['line', 'margin', 'picture', 'table', 'rightCol', 'heading', 'quote', 'code', 'callout', 'math', 'bullet', 'task', 'toggle']
    CARRIED.forEach((kind, i) => {
      for (const [side, at] of [['right', i], ['left', i + 5]]) {
        // Never beside what holds it (the toggle for its own line): that is the step after the loop.
        const key = rot(BESIDE, at, [kind, kind === 'leftCol' || kind === 'rightCol' ? 'rightCol' : '', kind === 'inToggle' ? 'toggle' : ''])
        out.push([kind, { type: 'beside', side, of: K[key].spec, ofKey: key, ofName: key === 'rightCol' ? 'the right column (a third column)' : K[key].name }])
      }
    })
    // The toggle's own line carried up onto its title's right: offered a place between the title and the body, the
    // drop split the toggle and the window stopped on "Invalid content for node details" (the first run, 18 Dec).
    out.push(['inToggle', { type: 'beside', side: 'right', holder: true, of: K.toggle.spec, ofKey: 'toggle', ofName: 'the toggle that holds it' }])
  }
  if (part === 'drag-into') {
    for (const host of Object.keys(HOSTS)) for (const kind of ['line', 'margin', 'task', 'picture']) out.push([kind, { type: 'into', host }, 'pair'])
    // A closed toggle's title takes it in, lit whole, and opens to show it (Notion's way, the owner, 18 Dec).
    out.push(['line', { type: 'shut', host: 'toggle' }, 'shut'])
    // Into a callout, then out of it by moving left at its foot.
    out.push(['margin', { type: 'into', host: 'callout' }, 'leave'])
    // An everyday drop just under a callout, at the left: outside it. The new rule never swallows ordinary drops.
    out.push(['line', { type: 'gap', where: 'below', outside: 'callout' }])
  }
  if (part === 'drag-off') {
    const VIA = ['margin', 'sidebar', 'sidebar-drop']
    CARRIED.forEach((kind, i) => {
      out.push([kind, { type: 'gap', where: 'below', ...gapTarget(rot(TARGETS, i + 4, [kind])) }, 'esc'])
      out.push([kind, { type: 'gap', where: 'above', ...gapTarget(rot(TARGETS, i + 9, [kind])) }, VIA[i % 3]])
    })
  }
  if (part === 'drag-vim') {
    out.push(['line', { type: 'gap', where: 'top' }])
    out.push(['margin', { type: 'beside', side: 'right', of: K.picture.spec, ofKey: 'picture', ofName: K.picture.name }])
    out.push(['task', { type: 'into', host: 'toggle' }, 'pair'])
    out.push(['heading', { type: 'gap', where: 'below', ...gapTarget('code') }, 'esc'])
    out.push(['picture', { type: 'gap', where: 'bottom' }])
    out.push(['leftCol', { type: 'gap', where: 'below', ...gapTarget('heading') }])
  }
  return out.filter((_, i) => i % SLICE_N === SLICE_K - 1)
}

/** A gap aimed at that is where the block already stands moves nothing: the next block is aimed at instead. */
async function notHome(kind, goal) {
  if (goal.type !== 'gap' || goal.outside) return goal
  const me = K[kind].spec
  if (goal.where === 'top') { const me2 = await locate(me), first = await locate({ edge: 'first' }); return me2 && first && Math.abs(me2.own.top - first.own.top) < 2 ? null : goal }
  if (goal.where === 'bottom') { const me2 = await locate(me), last = await locate({ edge: 'last' }); return me2 && last && Math.abs(me2.own.bottom - last.own.bottom) < 2 && Math.abs(me2.own.top - last.own.top) < 2 ? null : goal }
  if (goal.where === 'above' && (await adjacent(me, goal.of))) return null
  if (goal.where === 'below' && (await adjacent(goal.of, me))) return null
  return goal
}

async function vim(on) {
  await h.keyboard.press('Meta+k'); await wait(400); await type('Settings'); await wait(400); await h.keyboard.press('Enter'); await wait(1000)
  const field = h.locator('[data-page] input[placeholder^="Search"], input[placeholder="Search..."], input[placeholder="Search…"]').last()
  await field.click(); await h.keyboard.press('Meta+a'); await type('Vim keys'); await wait(400)
  const sw = h.locator('[data-setting-title="Vim keys"] [role="switch"]').first()
  await sw.scrollIntoViewIfNeeded()
  if ((await sw.getAttribute('aria-checked')) !== String(on)) await sw.click()
  await wait(250)
  const set = (await sw.getAttribute('aria-checked')) === String(on)
  await openIt(noteId, 'Plain words')
  await intoNote()
  if ((await vimMode()) === 'insert') { await h.keyboard.press('Escape'); await frame() }
  return set
}

try {
  await build()
  await ensure()
  base = await snap()
  baseOver = new Set((await state()).over)
  if (baseOver.size) console.log(`NOTE  at rest before any carry, words already on words: ${[...baseOver].join('; ')}`)
  for (const part of ['drag-gaps', 'drag-beside', 'drag-into', 'drag-off', 'drag-vim']) {
    if (!ONLY.includes(part)) continue
    const partStart = Date.now()
    if (part === 'drag-vim') {
      vimOn = await vim(true)
      check('drag-vim: Vim keys turned on by its switch in Settings, the note in Normal', vimOn && !!(await vimMode()), `mode ${await vimMode()}`)
      base = await snap()
    }
    const list = plan(part)
    let reached = 0
    console.log(`NOTE  ${part}: ${list.length} carries in slice ${SLICE_K}/${SLICE_N}`)
    for (const [kind, goal0, how] of list) {
      if (Date.now() - partStart > BUDGET) break
      reached++
      const goal = await notHome(kind, goal0)
      if (!goal) { console.log(`NOTE  ${part}: ${K[kind].name} already stands at ${goal0.where} ${goal0.ofName ?? ''}: no move to make, skipped`); continue }
      if (how === 'shut') {
        // Closed by its own arrow, as a person closes it; opened again by the restore.
        const was = await snap()
        const box = await hostBox('toggle')
        if (box?.open) { await h.mouse.click(box.left + 12, box.top + 12); await settle() }
        if ((await hostBox('toggle'))?.open) check(`${part}: the toggle closes by its arrow`, false, 'it stayed open')
        else await carry(part, kind, goal, { keep: true })
        await restore(was)
      } else if (how === 'leave') {
        const was = await snap()
        await carry(part, kind, goal, { keep: true })
        const landed = await locate(K[kind].spec)
        if (landed?.chain.includes(HOSTS[goal.host].type)) await carry(part, kind, { type: 'leave', host: goal.host }, { keep: true })
        else console.log(`NOTE  ${part}: ${K[kind].name} is not inside ${HOSTS[goal.host].name}, so it is not carried out of it`)
        await restore(was)
      } else if (how === 'pair') {
        // In, the drop kept; then out to the top, the drop kept; then both taken back.
        const was = await snap()
        const inside = await carry(part, kind, goal, { keep: true })
        const landed = await locate(K[kind].spec)
        if (inside && landed?.chain.includes(HOSTS[goal.host].type)) await carry(part, kind, { type: 'out', host: goal.host }, { keep: true })
        else console.log(`NOTE  ${part}: ${K[kind].name} is not inside ${HOSTS[goal.host].name}, so it is not carried out of it`)
        await restore(was)
      } else await carry(part, kind, goal, { via: how ?? null })
    }
    check(`${part} (slice ${SLICE_K}/${SLICE_N}): every carry of the slice was reached within ${BUDGET / 1000} s`, reached === list.length, `reached ${reached} of ${list.length}; run the rest as a smaller slice (QA_SLICE)`)
    console.log(`NOTE  time: ${part} took ${Math.round((Date.now() - partStart) / 1000)}s`)
    if (part === 'drag-vim') { await vim(false); vimOn = false }
  }
  check('no page errors in the whole walk', !newErrors(0).length, newErrors(0).slice(0, 3).join(' / ').slice(0, 400))
} catch (error) {
  check('ran to the end', false, error.message.split('\n').slice(0, 3).join(' | '))
  if (SHOTS) await h.screenshot({ path: `${SHOTS}/FAIL-stopped.png` }).catch(() => {})
} finally {
  // Never left holding the button.
  await h.mouse.up().catch(() => {})
  console.log(`NOTE  time: ${ONLY.join(',')} took ${Math.round((Date.now() - started) / 1000)}s`)
  await c.close()
}
done()
