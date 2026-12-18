// The pointer walk: the stress note, and the pointer moved over it as a person moves it, slowly, line by line, looking
// at what the app draws near it. The owner, 17-18 Dec: "when i say break the system i mean break the system";
// "suspicious that that is all you found, considering that not long after i try to break the app, i find issues". What
// they found was what the POINTER sees, which a keyboard walk never meets: the margin's "Click to write a note" 40 to
// 60 px above the pointer and hopping from block to block as it moved down ("why does it show up so far from cursor",
// "why does it seem to run away"); margin notes on words once a column layout was made; a block's grip and "+"
// jumping.
//
// The note is editor-stress's (heading, a line with a margin note, bullets with a nested one, numbers, a task, a quote,
// a callout, code, a table, a divider, a toggle, two columns, a picture, a link, a mention), built the same way through
// the screen, with one long line that wraps over several lines (a tall block). The window is 1440 by 900.
//
// Every sweep moves the pointer in steps of 8 px (each move in two small steps, as a hand moves) and, at every stop,
// reads every floating thing the app draws near it: the margin cue (.mf-margin-cue), the block's grip and "+"
// (.tiptap-drag-handle), a table's grips and add bars (.tiptap-table-grip, .tiptap-table-add), a column's grip and the
// seam between columns (.mf-column-grip, .mf-column-seam), the floating toolbar of a picked picture, any hover tip and
// the contents rail. Each stop is read twice: two frames after the move (is it gliding?) and once it has settled.
// The checks, each as a person would put it:
//   level      what is offered for the line under the pointer stands level with it: the cue's middle inside the line
//              the pointer is on (never the first line of a tall block, never a line away); the grip and "+" beside
//              the block the pointer is on
//   jump       nothing jumps: between two stops 8 px apart nothing moves over 40 px while it stays by one block,
//              and when it moves to another block, row or column it glides (a running change of its place, or caught
//              between its two places); the block a thing stands by is the one level with it to its right, or under
//              it in its column (a column's grip). A grip that went away comes back in place (pointer-gutter)
//   over       nothing it draws stands on the words (and, at each sweep's end, no words on words, no margin note on words)
//   flicker    nothing hides and shows again (or shows and hides) within three stops on one line
//   hand       every clickable floating thing shows the hand (a grip may show the open hand, "grab")
//   met        the sweep met what it is for (the margin sweep saw the cue): a sweep that saw nothing proves nothing
//   reach      a grip or "+" reached for in a straight line from the words, in 12 steps, stays shown all the way and is
//              under the pointer at the end, with the hand
// With QA_SHOTS, every failing stop leaves a picture (at most 8 a sweep), every sweep a strip of frames 50 ms apart
// (at most 40) from its start, and the first jump or flicker of a sweep is walked again with a strip of its own:
// strip-<sweep>-<n>-NN.jpg, strip-<sweep>-replay-NN.jpg, pointer-<sweep>-<check>-<n>.png.
//
// Parts (QA_ONLY, default pointer-margin), each its own launch:
//   pointer-margin   the margin room beside the page, down then up, with no look on
//   pointer-gutter   "Line numbers" turned on in Settings; down the numbers' column and down the grip and "+" column;
//                    the grip and the "+" reached for from a line's words
//   pointer-words    down the words' left edge, their middle and the right margin; then the gap between every two blocks
//   pointer-columns  across and down each column, across and down the picture (then the picture clicked and the same
//                    again, its toolbar up), across every row and down every column of the table; a column's grip and
//                    the table's row grip reached for
//   pointer-look     the "Margin" look turned on by the note's "…" › “Look” › “Margin”, and "Line numbers" on (as the
//                    owner has it): the margin column down and up, the grip column, the words' left edge
//   pointer-narrow   the window 1000 by 800: the margin room (if the page has one), the grip column, the words' left
//                    edge and middle
// Seams that stay, as in editor-stress: the picture comes in by a paste event (qa/pasteboard.mjs), the note is opened
// again by the main window's own "open this note" message, and a block is brought into sight by scrolling it there
// (a person scrolls; the wheel moves the page between the parts of a long sweep).
//   qa/run-one.sh out-x break-pointer QA_ONLY=pointer-margin QA_SHOTS=/tmp/pointer
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { mkdirSync, readFileSync } from 'node:fs'
import { paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const ONLY = (process.env.QA_ONLY ?? 'pointer-margin').split(',')
const SHOTS = process.env.QA_SHOTS ?? null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const started = Date.now()
// Each part is its own launch under solo.sh's 300 s: a sweep not started by 265 s is said, never silently left out.
const BUDGET = 265_000
const c = await sandbox({ width: 1440, height: 900 })
const { h } = c
h.setDefaultTimeout(6000)
const wait = (ms) => h.waitForTimeout(ms)
const frame = () => h.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
const shot = async (name) => SHOTS && h.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {})
const slug = (s) => s.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)
const type = (words) => h.keyboard.type(words, { delay: 8 })
const ED = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const TITLE = 'Pointer walk'
const OTHER = 'Why Rome fell'
const LONG = 'Long words that run on past the edge of the page and wrap, as a real paragraph does when a person writes out a thought in full, with a clause and then another, so that this one block stands three or four lines tall and the pointer can rest on its last line, far below its first.'

// --- copied from editor-stress: reading the note and moving about it as a person does
const stillOpen = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], .tiptap-slash-menu, .tiptap-block-menu, [data-search-sheet]')]
  .filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 4 && one.getAttribute('data-state') !== 'closed')
  .map((one) => `${one.getAttribute('role') ?? one.className.toString().split(' ')[0]}:${one.textContent.trim().slice(0, 40)}`))
const putAway = async () => { for (let i = 0; i < 4 && (await stillOpen()).length; i++) { await h.keyboard.press('Escape'); await wait(120) } }
const stopped = () => h.evaluate(() => document.querySelector('[data-broken]')?.textContent?.slice(0, 200) ?? '').catch(() => 'the window is gone')
const newErrors = (from) => c.errors.slice(from).filter((one) => /PAGEERROR|tiptap error|editor view is not available/i.test(one))
const outline = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  return ed ? ed.editor.getJSON().content.map((one) => `${one.type}:${JSON.stringify(one).match(/"text":"([^"]{0,18})/)?.[1] ?? ''}`) : []
}, ED)
/** Where the block holding `words` (or the first block of `kind`) stands, brought into sight: its box and a place on its words. */
const find = (spec) => h.evaluate(([ED, spec]) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  if (!ed) return null
  const view = ed.editor.view
  let hit = null
  view.state.doc.descendants((node, pos) => {
    if (hit) return false
    // Read a line whole: a margin note tied to a word splits its text in pieces (break-drag, 18 Dec).
    if (spec.words && node.isTextblock && node.textContent.includes(spec.words)) hit = { pos: pos + 1 + node.textContent.indexOf(spec.words), text: true }
    else if (!spec.words && node.type.name === spec.kind) hit = { pos, text: false }
    return !hit
  })
  if (!hit) return null
  const $pos = view.state.doc.resolve(hit.pos)
  const chain = []
  for (let d = 1; d <= $pos.depth; d++) chain.push($pos.node(d).type.name)
  const top = hit.text ? $pos.before(1) : hit.pos
  const dom = view.nodeDOM(hit.text ? top : hit.pos)
  const inner = hit.text ? view.domAtPos(hit.pos).node : null
  ;((inner ? (inner.nodeType === 1 ? inner : inner.parentElement) : null) ?? (dom?.nodeType === 1 ? dom : dom?.parentElement))?.scrollIntoView({ block: 'center', behavior: 'instant' })
  const box = (dom?.nodeType === 1 ? dom : dom?.parentElement)?.getBoundingClientRect()
  const line = inner ? (inner.nodeType === 1 ? inner : inner.parentElement).getBoundingClientRect() : box
  const at = hit.text ? view.coordsAtPos(hit.pos + 1) : null
  return {
    chain, index: $pos.index(0), top: Math.round(box?.top ?? 0), bottom: Math.round(box?.bottom ?? 0), left: Math.round(box?.left ?? 0), right: Math.round(box?.right ?? 0),
    line: line && { top: line.top, bottom: line.bottom, left: line.left, right: line.right },
    x: at ? at.left + 6 : (box.left + box.right) / 2, y: at ? (at.top + at.bottom) / 2 : (box.top + box.bottom) / 2,
  }
}, [ED, { words: spec.words ?? null, kind: spec.kind ?? null }])
/** Every visible margin note's box against every line of words in the note: none may stand on another. */
const marginOverWords = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  if (!ed) return ['no editor']
  const notes = [...ed.querySelectorAll('[data-margin-note] .mf-margin-text')].filter((one) => one.checkVisibility({ opacityProperty: true }) && one.getBoundingClientRect().width > 2)
  const hits = []
  const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
  const lines = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || n.parentElement.closest('[data-margin-note]')) continue
    const range = document.createRange(); range.selectNodeContents(n)
    for (const r of range.getClientRects()) if (r.width > 1) lines.push({ r, words: n.textContent.trim().slice(0, 24) })
  }
  for (const note of notes) {
    const m = note.getBoundingClientRect()
    for (const { r, words } of lines) {
      const w = Math.min(m.right, r.right) - Math.max(m.left, r.left), hh = Math.min(m.bottom, r.bottom) - Math.max(m.top, r.top)
      if (w > 2 && hh > 2) hits.push(`“${note.textContent.trim().slice(0, 16)}” over “${words}”`)
    }
  }
  return [...new Set(hits)]
}, ED)
const wordsOverWords = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  if (!ed) return ['no editor']
  const rects = []
  const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement
    if (!n.textContent.trim() || el.closest('.katex-mathml') || (() => { for (let e = el; e && e !== document.body; e = e.parentElement) { const st = getComputedStyle(e); if (st.clip === 'rect(0px, 0px, 0px, 0px)' || (st.overflow === 'hidden' && e.getBoundingClientRect().width <= 1)) return true } return false })() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const range = document.createRange(); range.selectNodeContents(n)
    for (const r of range.getClientRects()) if (r.width > 2 && r.height > 4) rects.push({ r, n, words: n.textContent.trim().slice(0, 20) })
  }
  const hits = []
  for (let i = 0; i < rects.length && hits.length < 4; i++) for (let j = i + 1; j < rects.length && hits.length < 4; j++) {
    const a = rects[i], b = rects[j]
    if (a.n === b.n) continue
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), hh = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
    if (w > 3 && hh > Math.min(a.r.height, b.r.height) * 0.45) hits.push(`“${a.words}” on “${b.words}”`)
  }
  return hits
}, ED)
/** Words running off the page sideways: the note's pane scrolls sideways. */
const sideways = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  const pane = ed?.closest('[data-open]')
  return pane && pane.scrollWidth > pane.clientWidth + 2 ? `the note's pane scrolls sideways (${pane.scrollWidth} > ${pane.clientWidth})` : ''
}, ED)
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
  // ⌘→ is the end of a line on a Mac: End only scrolls the page there.
  if (!at.empty) { await h.keyboard.press('Meta+ArrowRight'); await h.keyboard.press('Enter'); await wait(60) }
}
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

let noteId = null, otherId = null
/** The stress note, built as a person writes one (editor-stress's build), and one long line that wraps. */
async function build() {
  otherId = await newPage(OTHER)
  await type('Decline came from within.'); await wait(400)
  noteId = await newPage(TITLE)
  check('two pages made with Writing’s “New”', !!otherId && !!noteId && otherId !== noteId, JSON.stringify({ otherId, noteId }))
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
  await type('Link words https://example.org/stress '); await wait(150); await nextLine()
  await type(`Mention words @${OTHER.slice(0, 8)}`); await wait(800); await h.keyboard.press('Enter'); await wait(300); await nextLine()
  await type(LONG); await nextLine()
  await type('Plain words to move.'); await wait(200)
  // The margin note on the line, by its key, as a power user adds one.
  const line = await find({ words: 'Paragraph words' })
  await h.mouse.click(line.x + 30, line.y); await frame()
  await h.keyboard.press('Meta+Alt+m'); await wait(500)
  const field = h.locator(`${ED} [data-margin-note] .mf-margin-text`).first()
  if (await field.count() && !(await h.evaluate(() => !!document.activeElement?.closest('[data-margin-note]')))) await field.click()
  await type('Margin words'); await h.keyboard.press('Enter'); await wait(300)
  await putAway()
  const made = await outline()
  console.log('MADE', JSON.stringify(made))
  const facts = await h.evaluate(([ED, start]) => {
    const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
    const seen = new Set()
    let margin = false, tall = 0
    // A note is tied to its words now (a mark), or to a whole block (an attribute).
    ed.editor.state.doc.descendants((node) => { seen.add(node.type.name); if (node.attrs?.margin || node.marks?.some((mark) => mark.attrs?.margin)) margin = true })
    ed.querySelectorAll('p').forEach((p) => { if (p.textContent.startsWith(start)) tall = Math.round(p.getBoundingClientRect().height / (parseFloat(getComputedStyle(p).lineHeight) || parseFloat(getComputedStyle(p).fontSize) * 1.5)) })
    return { kinds: [...seen], margin, tall }
  }, [ED, LONG.slice(0, 20)])
  const want = ['heading', 'paragraph', 'bulletList', 'orderedList', 'taskList', 'blockquote', 'callout', 'codeBlock', 'table', 'horizontalRule', 'details', 'columns', 'image']
  const missing = want.filter((one) => !facts.kinds.includes(one))
  check('the note typed with "/" holds every kind of block, a margin note and a line tall enough to wrap', missing.length === 0 && facts.margin && facts.tall >= 2, `missing: ${missing.join(', ') || 'none'}; margin note ${facts.margin}; the long line stands ${facts.tall} lines tall`)
  await shot('pointer-built')
}

// --- turning things on as a person does
/** A switch in Settings, found by its search, turned on; then back to the note. */
async function settingOn(title) {
  await h.keyboard.press('Meta+k'); await wait(400); await type('Settings'); await wait(400); await h.keyboard.press('Enter'); await wait(1000)
  const field = h.locator('[data-page] input[placeholder^="Search"], input[placeholder="Search..."], input[placeholder="Search…"]').last()
  await field.click(); await h.keyboard.press('Meta+a'); await type(title); await wait(400)
  const on = h.locator(`[data-setting-title="${title}"] [role="switch"]`).first()
  await on.scrollIntoViewIfNeeded()
  if ((await on.getAttribute('aria-checked')) !== 'true') await on.click()
  await wait(250)
  const is = (await on.getAttribute('aria-checked')) === 'true'
  await openIt(noteId, 'Plain words')
  await wait(500)
  return is
}
/** The note's "…" › “Look” › “Margin”. */
async function marginLook() {
  const MORE = '[data-open] [data-note-head] [aria-label="More"]'
  const OPEN = '[role="menu"][data-state="open"]'
  await putAway()
  await h.locator(MORE).last().click(); await h.locator(OPEN).first().waitFor({ timeout: 3000 })
  const look = h.locator(`${OPEN} [data-menu-line="Look"]`).last()
  await look.hover(); await wait(300)
  if (!(await h.locator(`${OPEN} [data-menu-line="Margin"]`).last().isVisible())) { await look.click(); await wait(250) }
  await h.locator(`${OPEN} [data-menu-line="Margin"]`).last().click(); await wait(1200)
  await putAway()
  return h.evaluate(() => !!document.querySelector('[data-open][data-look-margin]'))
}

// --- what the app draws near the pointer
// `level`: 'line' (beside the line the pointer is on) or 'block' (beside the block); `over`: may never stand on words;
// `click`: its parts a person clicks, which show the hand ("grab" allowed where `grab`).
const THINGS = {
  'margin cue': { q: '.mf-margin-cue', level: 'line', over: true },
  'grip and +': { q: '[data-open] .tiptap-drag-handle', level: 'block', over: true, click: ['[data-open] .tiptap-drag-handle-grip', '[data-open] .tiptap-drag-handle button[aria-label="Insert a block below"]'], grab: true },
  'table row grip': { q: '.tiptap-table-grip.is-row', over: true, click: ['.tiptap-table-grip.is-row'], grab: true },
  'table column grip': { q: '.tiptap-table-grip.is-column', over: true, click: ['.tiptap-table-grip.is-column'], grab: true },
  'table add-a-row bar': { q: '.tiptap-table-add.is-row', over: true, click: ['.tiptap-table-add.is-row'] },
  'table add-a-column bar': { q: '.tiptap-table-add.is-column', over: true, click: ['.tiptap-table-add.is-column'] },
  'column grip': { q: '.mf-column-grip', over: true, click: ['.mf-column-grip'], grab: true },
  // A strip laid over the gap between two columns, to make them wider or narrower: a drag, not a click.
  'column seam': { q: '.mf-column-seam', over: false },
  'floating toolbar': { q: '.tiptap-toolbar[data-variant="floating"]', over: true, click: ['.tiptap-toolbar[data-variant="floating"] button:not(:disabled)'] },
  // A tip floats over the page by design and the rail peeks over it: read for flicker and jumps only.
  'hover tip': { q: '[role="tooltip"], [data-title-tips]', over: false },
  'contents rail': { q: '.mf-rail-body', over: false },
}

/**
 * One stop, read in the page: every thing's place two frames after the move (and whether it is animating), then again
 * once nothing animates or moves (at most 24 frames); the line and block the pointer is on; what stands on words; the
 * cursor of every clickable part on show.
 */
const record = ([ED, px, py, THINGS]) => new Promise((resolve) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  if (!ed) return resolve(null)
  const shownOf = (el) => {
    if (!el || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return 0
    const r = el.getBoundingClientRect()
    if (r.width <= 1 || r.height <= 1) return 0
    let o = 1
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
    return o > 0.05 ? o : 0
  }
  const leaves = [...ed.querySelectorAll('p, h1, h2, h3, h4, h5, h6, pre, hr, img, summary')]
    .filter((el) => !el.closest('[data-margin-note]') && el.getBoundingClientRect().height > 0)
  const leafRects = leaves.map((el) => el.getBoundingClientRect())
  /** The leaf nearest a point (0 when inside it); the smallest of those it is inside. */
  const nearest = (x, y) => {
    let best = -1, bestD = Infinity, bestA = Infinity
    leafRects.forEach((r, i) => {
      const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom)
      const d = Math.hypot(dx, dy), a = r.width * r.height
      if (d < bestD - 0.5 || (Math.abs(d - bestD) <= 0.5 && a < bestA)) { best = i; bestD = d; bestA = a }
    })
    return best
  }
  /**
   * The block a floating thing stands by: the leaf level with it and to its right (a grip, a cue, a row's grip), else
   * the leaf under it in its column (a column's grip, above its first cell), else the nearest. The nearest alone named
   * the code block over a table for every column's grip, and one leaf for the grip beside either of two columns.
   */
  const besideOf = (x, y) => {
    let best = -1, bestD = Infinity
    leafRects.forEach((r, i) => {
      const d = y >= r.top - 2 && y <= r.bottom + 2 && r.left >= x - 2 ? r.left - x : x >= r.left - 2 && x <= r.right + 2 && r.top >= y - 2 ? r.top - y : Infinity
      if (d < bestD) { best = i; bestD = d }
    })
    return best >= 0 ? best : nearest(x, y)
  }
  const topOf = (el) => { let e = el; while (e.parentElement && e.parentElement !== ed) e = e.parentElement; return e }
  const linesOf = (el) => {
    const rs = []
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim() || n.parentElement.closest('[data-margin-note]')) continue
      const range = document.createRange(); range.selectNodeContents(n)
      for (const r of range.getClientRects()) if (r.width > 1) rs.push({ top: r.top, bottom: r.bottom })
    }
    rs.sort((a, b) => a.top - b.top)
    const out = []
    for (const r of rs) {
      const last = out.at(-1)
      if (last && Math.min(last.bottom, r.bottom) - Math.max(last.top, r.top) > (r.bottom - r.top) / 2) { last.top = Math.min(last.top, r.top); last.bottom = Math.max(last.bottom, r.bottom) }
      else out.push({ ...r })
    }
    return out
  }
  // The pointer's line: by its height, on the words (a pointer in a margin is level with the words beside it).
  const box = ed.getBoundingClientRect(), st = getComputedStyle(ed)
  const wx = Math.min(Math.max(px, box.left + parseFloat(st.paddingLeft) + 2), box.right - parseFloat(st.paddingRight) - 2)
  const inside = leafRects.map((r, i) => (py >= r.top && py <= r.bottom ? i : -1)).filter((i) => i >= 0)
  let ptr = { gap: true, key: 'gap' }
  // A bar laid over the page (the note's head, the capture bar at its foot: sticky or fixed) covers the words under
  // it: the pointer is on that bar, not on a line, so nothing is owed level with the hidden line (it read the grip 489px
  // away from a link line under the capture bar, and a head chip's tip as flicker on a line under the head).
  const covering = (() => {
    const at = document.elementFromPoint(px, py)
    let scroller = ed.parentElement
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement
    // Outside the note's scroller altogether (a head above it): the line is clipped away under it.
    if (at && scroller && !scroller.contains(at)) return at
    for (let e = at; e && e !== document.documentElement; e = e.parentElement) {
      if (e === ed || e.contains(ed)) return null
      if (/^(sticky|fixed)$/.test(getComputedStyle(e).position)) return e
    }
    return null
  })()
  if (covering) ptr = { gap: true, key: 'covered' }
  else if (inside.length) {
    const i = inside.reduce((a, b) => { const ra = leafRects[a], rb = leafRects[b]; const da = Math.max(ra.left - wx, 0, wx - ra.right), db = Math.max(rb.left - wx, 0, wx - rb.right); return db < da || (db === da && rb.width * rb.height < ra.width * ra.height) ? b : a })
    const el = leaves[i]
    const lines = linesOf(el)
    const li = lines.findIndex((l) => py >= l.top && py <= l.bottom)
    const block = (el.closest('li') ?? topOf(el)).getBoundingClientRect()
    const host = el.closest('li') ?? topOf(el)
    // What a failure needs to say why: what the pointer is over, and the place the editor reads there (the drag handle
    // asks the editor at the first block's left edge, 5 px in, as @tiptap/extension-drag-handle clamps it).
    const over = document.elementFromPoint(px, py)
    const first = ed.firstElementChild?.getBoundingClientRect()
    const read = first ? ed.editor.view.posAtCoords({ left: first.left + 5, top: py }) : null
    let path = 'nothing'
    if (read) { const $p = ed.editor.state.doc.resolve(read.pos); path = Array.from({ length: $p.depth + 1 }, (_, d) => $p.node(d).type.name).join(' > ') + (read.inside >= 0 ? ` (inside ${ed.editor.state.doc.nodeAt(read.inside)?.type.name})` : ' (between blocks)') }
    const takesNote = !!el.textContent.trim() && !el.closest('table, pre, .mf-columns, [data-type="columns"]') && !host.querySelector('[data-margin-note]') && !/^(HR|IMG)$/.test(el.tagName)
    ptr = {
      gap: false, leaf: i, words: el.textContent.trim().slice(0, 28), line: li >= 0 ? lines[li] : null, lineNo: li, lines: lines.length,
      block: { top: block.top, bottom: block.bottom }, takesNote,
      why: `the pointer is over ${over ? `${over.tagName.toLowerCase()}${over.classList.length ? '.' + [...over.classList].slice(0, 2).join('.') : ''}` : 'nothing'}; the editor reads that height as ${path}`, key: li >= 0 ? `line@${Math.round(lines[li].top)}` : `leaf${i}`,
    }
  }
  const grab = () => {
    const out = {}
    for (const [name, t] of Object.entries(THINGS)) {
      const el = [...document.querySelectorAll(t.q)].find((one) => shownOf(one))
      if (!el) { out[name] = null; continue }
      const r = el.getBoundingClientRect()
      // Moving: a running change of its place or size, not a hover's colour or a fade on one of its buttons.
      const anim = el.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && (!a.transitionProperty || /^(top|left|right|bottom|width|height|transform|translate)$/.test(a.transitionProperty)))
      const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2
      const owner = besideOf(x, y)
      out[name] = { x, y, l: r.left, t: r.top, r: r.right, b: r.bottom, anim, owner, by: owner >= 0 ? leaves[owner].textContent.trim().slice(0, 20) : '' }
    }
    return out
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const early = grab()
    // A move that starts a frame or two after the early read (the app placing it after a promise or a render) is still
    // a glide if any frame while it settles shows it moving.
    const moving = {}
    let frames = 0, lastSig = null
    const settle = () => {
      const late = grab()
      for (const [name, v] of Object.entries(late)) if (v?.anim) moving[name] = true
      const sig = JSON.stringify(Object.values(late).map((v) => v && [Math.round(v.x), Math.round(v.y)]))
      const busy = Object.values(late).some((v) => v?.anim)
      if ((!busy && sig === lastSig) || frames++ > 24) {
        // What stands on words: each thing that may not, against every line of words in the note and the line numbers.
        const words = []
        const roots = [ed, ...document.querySelectorAll('[data-open] .mf-lines')]
        for (const root of roots) {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const el = n.parentElement
            if (!n.textContent.trim() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
            const range = document.createRange(); range.selectNodeContents(n)
            for (const r of range.getClientRects()) if (r.width > 2 && r.height > 4) words.push({ r, el, said: n.textContent.trim().slice(0, 20) })
          }
        }
        const over = []
        for (const [name, t] of Object.entries(THINGS)) {
          if (!t.over || !late[name]) continue
          const el = [...document.querySelectorAll(t.q)].find((one) => shownOf(one))
          const m = late[name]
          for (const w of words) {
            if (el.contains(w.el)) continue
            const ow = Math.min(m.r - 1, w.r.right) - Math.max(m.l + 1, w.r.left), oh = Math.min(m.b - 1, w.r.bottom) - Math.max(m.t + 1, w.r.top)
            if (ow > 2 && oh > 2) { over.push(`the ${name} on “${w.said}”`); break }
          }
        }
        // The cursor a person sees on each clickable part on show: the element at its middle, as the pointer would find it.
        const cursors = []
        for (const [name, t] of Object.entries(THINGS)) {
          if (!t.click || !late[name]) continue
          for (const q of t.click) for (const el of [...document.querySelectorAll(q)].filter((one) => shownOf(one))) {
            const r = el.getBoundingClientRect()
            const top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)
            const at = top && el.contains(top) ? top : el
            cursors.push({ name, part: (el.getAttribute('aria-label') ?? el.className.toString().split(' ')[0]).slice(0, 30), cursor: getComputedStyle(at).cursor, grab: !!t.grab })
          }
        }
        return resolve({ early, late, ptr, over, cursors, moving })
      }
      lastSig = sig
      requestAnimationFrame(settle)
    }
    requestAnimationFrame(settle)
  }))
})

/** A strip of frames 50 ms apart, at most 40, while the pointer moves; stopped and waited for before going on. */
function strip(name) {
  if (!SHOTS) return { stop: async () => {} }
  let on = true, n = 0
  const run = (async () => {
    while (on && n < 40) {
      const t = Date.now()
      await h.screenshot({ path: `${SHOTS}/strip-${name}-${String(++n).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 60, scale: 'css', timeout: 3000 }).catch(() => {})
      const left = 50 - (Date.now() - t)
      if (left > 0) await new Promise((r) => setTimeout(r, left))
    }
  })()
  return { stop: async () => { on = false; await run } }
}

const KINDS = ['level', 'jump', 'over', 'flicker', 'hand']
/** A sweep: its stops, what failed in each kind, and what it met. */
const sweepOf = (name, lane, expect = []) => ({ name, lane, expect, fails: Object.fromEntries(KINDS.map((k) => [k, []])), seen: {}, stops: 0, shots: 0, walks: 0, hands: new Set(), motion: null, replayed: false })
const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

/** Judges one stop against the one before and the two before that; says which kinds failed here. */
function judge(S, p, r, prev, recent) {
  const failed = new Set()
  const add = (kind, said) => { failed.add(kind); if (S.fails[kind].length < 40) S.fails[kind].push(`at ${Math.round(p.x)},${Math.round(p.y)}: ${said}`) }
  const { late, early, ptr } = r
  for (const [name, v] of Object.entries(late)) if (v) S.seen[name] = (S.seen[name] ?? 0) + 1
  // Level with what the pointer is on.
  const cue = late['margin cue']
  if (S.lane === 'margin' && cue && ptr.takesNote && ptr.line) {
    const { top, bottom } = ptr.line
    if (cue.y < top - 2 || cue.y > bottom + 2) add('level', `the margin cue's middle stands ${Math.round(Math.abs(cue.y - (top + bottom) / 2))}px ${cue.y < top ? 'above' : 'below'} the line the pointer is on (“${ptr.words}”, line ${ptr.lineNo + 1} of ${ptr.lines})`)
  }
  const grip = late['grip and +']
  if (grip && !ptr.gap && ptr.block) {
    if (grip.y < ptr.block.top - 2 || grip.y > ptr.block.bottom + 2) add('level', `the grip and + stand ${Math.round(grip.y < ptr.block.top ? ptr.block.top - grip.y : grip.y - ptr.block.bottom)}px ${grip.y < ptr.block.top ? 'above' : 'below'} the block the pointer is on (“${ptr.words}”), beside “${grip.by}”; ${ptr.why}`)
  }
  // Nothing jumps: a move to another block (or row, or column) glides, and so does any move over 40 px by one block
  // (from a whole block to a line in it, as a column's words from their row of columns). A glide is a running change
  // of its place, or a place caught between the two: a snap and a hover's colour fading at once is still a snap.
  if (prev) for (const [name, b] of Object.entries(late)) {
    const a = prev.late[name]
    if (!a || !b) continue
    const d = near(a, b)
    const e = early[name]
    const glided = !!e && (e.anim || !!r.moving?.[name] || (near(e, a) > 1 && near(e, b) > 1))
    if (glided || d <= (a.owner === b.owner ? 40 : 4)) continue
    add('jump', a.owner === b.owner
      ? `the ${name} jumped ${Math.round(d)}px in one frame by “${b.by}”`
      : `the ${name} went ${Math.round(d)}px from “${a.by}” to “${b.by}” in one frame, no glide (${Math.round(a.x)},${Math.round(a.y)} to ${Math.round(b.x)},${Math.round(b.y)})`)
  }
  // Over words.
  for (const said of r.over) add('over', said)
  // Flicker: three stops on one line, a thing on, off, on (or off, on, off).
  if (recent.length >= 2) {
    const three = [...recent.slice(-2).map((one) => one.r), r]
    if (three.every((one) => one.ptr.key === ptr.key && !ptr.gap)) for (const name of Object.keys(late)) {
      const v = three.map((one) => (one.late[name] ? 1 : 0)).join('')
      if (v === '101' || v === '010') add('flicker', `the ${name} went ${v === '101' ? 'away and came back' : 'up and away again'} within three stops on “${ptr.words}”`)
    }
  }
  // The hand on every clickable part on show, told once per part and cursor.
  for (const one of r.cursors) {
    const ok = one.cursor === 'pointer' || (one.grab && /^(grab|grabbing)$/.test(one.cursor))
    const key = `${one.name}|${one.part}|${one.cursor}`
    if (!ok && !S.hands.has(key)) { S.hands.add(key); add('hand', `the ${one.name}'s “${one.part}” shows the “${one.cursor}” cursor`) }
  }
  return [...failed]
}

/** The pointer moved through `points` (each 8 px from the last, in two small steps), every stop read and judged. */
async function walk(S, points, { replay = false } = {}) {
  const n = S.walks++
  const film = strip(`${slug(S.name)}-${replay ? 'replay' : n}`)
  let prev = null
  const recent = []
  const startedAt = S.motion
  try {
    for (let i = 0; i < points.length && S.stops < 600; i++) {
      const p = points[i]
      await h.mouse.move(p.x, p.y, { steps: 2 })
      const r = await h.evaluate(record, [ED, p.x, p.y, THINGS])
      if (!r) throw new Error('the note\'s editor is gone')
      if (!replay) {
        S.stops++
        const failed = judge(S, p, r, prev, recent)
        if (failed.length && S.shots < 8) { S.shots++; await shot(`pointer-${slug(S.name)}-${failed.join('-')}-${S.shots}`) }
        if (!S.motion && failed.some((k) => k === 'jump' || k === 'flicker')) S.motion = { points, i }
      }
      prev = r
      recent.push({ r }); if (recent.length > 2) recent.shift()
    }
  } finally { await film.stop() }
  // The first jump or flicker of the sweep, walked again with a strip of its own, from four stops before it.
  if (!replay && S.motion && S.motion !== startedAt && !S.replayed && S.motion.points === points) {
    S.replayed = true
    const { i } = S.motion
    await h.mouse.move(points[Math.max(0, i - 5)].x, points[Math.max(0, i - 5)].y, { steps: 2 })
    await walk(S, points.slice(Math.max(0, i - 4), i + 6), { replay: true })
  }
}

/** The note's scroller and how much of the note shows in the window. */
const sight = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  let sc = null
  for (let e = ed.parentElement; e; e = e.parentElement) { const st = getComputedStyle(e); if (/(auto|scroll)/.test(st.overflowY) && e.scrollHeight > e.clientHeight + 4) { sc = e; break } }
  const s = sc ? sc.getBoundingClientRect() : { top: 0, bottom: innerHeight }
  const r = ed.getBoundingClientRect()
  const top = Math.max(r.top, s.top, 0), bottom = Math.min(r.bottom, s.bottom, innerHeight)
  return { top, bottom, more: r.bottom > bottom + 4, less: r.top < top - 4, at: sc ? sc.scrollTop : scrollY }
}, ED)
/** The wheel, as a person scrolls, then still until the page is (at most 40 frames). */
async function wheel(dy, x, y) {
  const before = (await sight()).at
  await h.mouse.wheel(0, dy)
  let last = null
  for (let i = 0; i < 40; i++) { await frame(); const now = (await sight()).at; if (now === last) break; last = now }
  if ((await sight()).at === before) {
    // The pointer stood where nothing scrolls (a margin outside the pane): over the words, as a hand goes to scroll.
    const box = await h.evaluate((ED) => { const r = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: Math.min(Math.max(r.top + 40, 200), innerHeight - 200) } }, ED)
    await h.mouse.move(box.x, box.y, { steps: 3 }); await h.mouse.wheel(0, dy)
    last = null
    for (let i = 0; i < 40; i++) { await frame(); const now = (await sight()).at; if (now === last) break; last = now }
    await h.mouse.move(x, y, { steps: 3 })
  }
}

/** Down (or up) a column of the window at `x`, over the whole note: a screen at a time, scrolled by the wheel between. */
async function vertical(S, x, { up = false } = {}) {
  for (let i = 0; i < 8 && (up ? (await sight()).more : (await sight()).less); i++) await wheel(up ? 2400 : -2400, x, 450)
  for (let seg = 0; seg < 8; seg++) {
    const v = await sight()
    const ys = []
    for (let y = v.top + 4; y <= v.bottom - 4; y += 8) ys.push(y)
    if (up) ys.reverse()
    await h.mouse.move(x, ys[0], { steps: 4 })
    await walk(S, ys.map((y) => ({ x, y })))
    if (up ? !v.less : !v.more) break
    await wheel((up ? -1 : 1) * Math.max(200, v.bottom - v.top - 120), x, ys.at(-1))
  }
}
/** A straight path from `a` to `b`, a stop every 8 px. */
const path = (a, b) => {
  const n = Math.max(1, Math.round(near(a, b) / 8))
  return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }))
}

/** The sweep's checks: one per kind, and that it met what it is for; then the whole note read for words on words. */
async function verdict(S) {
  const over = await wordsOverWords(), notes = await marginOverWords(), side = await sideways()
  if (over.length && over[0] !== 'no editor') S.fails.over.push(`words on words: ${over.join('; ')}`)
  if (notes.length) S.fails.over.push(`a margin note on words: ${notes.slice(0, 2).join('; ')}`)
  if (side) S.fails.over.push(side)
  const say = (kind) => (S.fails[kind].length ? `${S.fails[kind].length} stop(s): ${S.fails[kind].slice(0, 4).join(' | ')}` : '')
  console.log(`NOTE  ${S.name}: ${S.stops} stops; seen ${Object.entries(S.seen).map(([k, v]) => `${k} at ${v}`).join(', ') || 'nothing'}`)
  if (S.expect.length) check(`${S.name}: the pointer met what this sweep is for (${S.expect.join(', ')})`, S.expect.every((one) => S.seen[one]), `seen: ${JSON.stringify(S.seen)}`)
  check(`${S.name}: what is offered for the line under the pointer stands level with that line, not a line or a block away`, !S.fails.level.length, say('level'))
  check(`${S.name}: nothing jumps: nothing moves over 40px while it stays with one block, and moving to another block it glides`, !S.fails.jump.length, say('jump'))
  check(`${S.name}: nothing the app draws near the pointer stands on the words`, !S.fails.over.length, say('over'))
  check(`${S.name}: nothing flickers: nothing hides and shows again within three stops on one line`, !S.fails.flicker.length, say('flicker'))
  check(`${S.name}: every clickable thing that showed has the hand cursor (a grip may show the open hand)`, !S.fails.hand.length, say('hand'))
}

/** A thing reached for from a place on the words in a straight line, 12 steps: shown at every step, under the pointer at the end, with the hand. */
async function reach(label, from, q, grab = false) {
  const shownAt = () => h.evaluate((q) => {
    const el = [...document.querySelectorAll(q)].find((one) => {
      if (!one.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
      let o = 1; for (let e = one; e && e !== document.documentElement; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
      const r = one.getBoundingClientRect(); return o > 0.05 && r.width > 1 && r.height > 1
    })
    if (!el) return null
    const r = el.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }
  }, q)
  const problems = []
  try {
    await h.mouse.move(from.x, from.y, { steps: 4 }); await frame(); await wait(200)
    const to = await shownAt()
    if (!to) throw new Error('it never showed with the pointer on the words')
    for (let i = 1; i <= 12; i++) {
      const x = from.x + ((to.x - from.x) * i) / 12, y = from.y + ((to.y - from.y) * i) / 12
      await h.mouse.move(x, y); await frame()
      if (!(await shownAt())) problems.push(`gone at step ${i} (${Math.round(x)},${Math.round(y)})`)
    }
    await wait(200)
    const end = await h.evaluate(([q, x, y]) => {
      const top = document.elementFromPoint(x, y)
      const thing = [...document.querySelectorAll(q)].find((one) => one.contains(top))
      return { under: !!thing, cursor: top ? getComputedStyle(top).cursor : 'none', at: top ? `${top.tagName.toLowerCase()}.${[...top.classList].join('.')}` : 'nothing' }
    }, [q, to.x, to.y])
    if (!end.under) problems.push(`at the end the pointer is on ${end.at}, not on it`)
    else if (!(end.cursor === 'pointer' || (grab && /^grab/.test(end.cursor)))) problems.push(`it shows the “${end.cursor}” cursor`)
  } catch (error) { problems.push(error.message.split('\n')[0]) }
  if (problems.length) await shot(`pointer-reach-${slug(label)}`)
  check(`${label}: reached for in a straight line from the words, it stays shown all the way and is under the pointer at the end, with the hand`, !problems.length, problems.slice(0, 4).join(' | '))
}

/** The lanes of the window a person's pointer runs down: the margin room or column, the numbers, the grip, the words. */
const lanes = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  const st = getComputedStyle(ed), box = ed.getBoundingClientRect()
  const em = parseFloat(st.fontSize) || 16, rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const words = box.left + parseFloat(st.paddingLeft), wordsRight = box.right - parseFloat(st.paddingRight)
  // Where the app itself says the margin is (margin-notes.ts `column`): the look's column, or the room beside a wide page.
  let margin = null
  if (ed.closest('[data-look-margin]') && st.getPropertyValue('--mf-margin-col').trim()) {
    const left = box.left + (parseFloat(st.getPropertyValue('--mf-margin-start')) || 0.5) * em
    const width = (parseFloat(st.getPropertyValue('--mf-margin-col')) || 8) * em - 0.75 * em
    margin = (left + Math.min(words, left + width)) / 2
  } else {
    const room = parseFloat(st.getPropertyValue('--mf-note-room'))
    if (room) margin = box.left - (0.75 + room) * rem + ((room - 0.6) * rem) / 2
  }
  const num = [...document.querySelectorAll('[data-open] .mf-lines > .mf-line')].find((one) => one.checkVisibility() && one.textContent.trim())?.getBoundingClientRect()
  return { margin, words, wordsRight, middle: (words + wordsRight) / 2, numbers: num ? (num.left + num.right) / 2 : null, right: Math.min(wordsRight + 40, innerWidth - 12) }
}, ED)
/** The grip's and the "+"'s column: read off the handle once it shows beside the heading. */
async function gripLane() {
  const at = await find({ words: 'Heading words' })
  await h.mouse.move(at.x + 20, at.y, { steps: 4 })
  await h.waitForFunction(() => { const g = document.querySelector('[data-open] .tiptap-drag-handle-grip'); return !!g && g.getBoundingClientRect().width > 0 && Number(getComputedStyle(g.closest('.tiptap-drag-handle')).opacity) > 0.5 }, null, { timeout: 3000 }).catch(() => {})
  return h.evaluate(() => {
    const g = document.querySelector('[data-open] .tiptap-drag-handle-grip')?.getBoundingClientRect()
    const p = document.querySelector('[data-open] .tiptap-drag-handle button[aria-label="Insert a block below"]')?.getBoundingClientRect()
    return { grip: g?.width ? (g.left + g.right) / 2 : null, plus: p?.width ? (p.left + p.right) / 2 : null }
  })
}

const sweeps = []
/** One sweep run, if there is time left in the part; one not run is said. */
async function run(name, lane, expect, go) {
  if (Date.now() - started > BUDGET) { sweeps.push({ name, skipped: true }); return }
  const S = sweepOf(name, lane, expect)
  const errorsAt = c.errors.length
  try { await go(S) } catch (error) { check(`${name}: the sweep ran`, false, error.message.split('\n')[0]); await shot(`pointer-${slug(name)}-stopped`) }
  await verdict(S)
  const broke = await stopped(), errors = newErrors(errorsAt)
  check(`${name}: the window still runs and no error came while the pointer moved`, !broke && !errors.length, [broke, ...errors.slice(0, 2)].filter(Boolean).join(' | ').slice(0, 300))
  sweeps.push({ name })
  await h.mouse.move(5, 5, { steps: 3 })
}
const down = (x, opts) => async (S) => { if (x == null) throw new Error('no such column of the window here'); await vertical(S, x, opts) }

try {
  await build()
  await putAway()
  await h.mouse.move(5, 5)

  if (ONLY.includes('pointer-margin')) {
    const L = await lanes()
    if (L.margin == null) console.log('NOTE  no margin room beside the page at 1440 wide: the margin sweeps are left out')
    else {
      await run('the margin room, down', 'margin', ['margin cue'], down(L.margin))
      await run('the margin room, up', 'margin', ['margin cue'], down(L.margin, { up: true }))
    }
  }

  if (ONLY.includes('pointer-gutter')) {
    check('“Line numbers” turned on by its switch in Settings', await settingOn('Line numbers'))
    const L = await lanes(), G = await gripLane()
    await run('the line numbers’ column, down', 'numbers', ['grip and +'], down(L.numbers))
    await run('the grip and “+” column, down', 'grip', ['grip and +'], down(G.grip))
    const b = await find({ words: 'Bullet words' })
    await reach('the grip beside a bullet', { x: b.x + 20, y: b.y }, '[data-open] .tiptap-drag-handle-grip', true)
    const t = await find({ words: 'Task words' })
    await reach('the “+” beside a task', { x: t.x + 20, y: t.y }, '[data-open] .tiptap-drag-handle button[aria-label="Insert a block below"]')
    // Gliding is for a grip on show. One that went away (the pointer off the page past its second of grace) comes back
    // beside the block the pointer comes to, from its first frame, never sliding in from the block it last stood by.
    const hd = await find({ words: 'Heading words' })
    await h.mouse.move(hd.x + 20, hd.y, { steps: 4 }); await wait(300)
    await h.mouse.move(5, 5, { steps: 3 }); await wait(1500)
    const tk = await find({ words: 'Task words' }); await frame()
    await h.mouse.move(tk.x + 20, tk.y, { steps: 2 })
    const back = await h.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const g = document.querySelector('[data-open] .tiptap-drag-handle')?.getBoundingClientRect()
      resolve(g ? (g.top + g.bottom) / 2 : null)
    }))))
    const bar = await find({ words: 'Task words' })
    check('the grip, gone and brought back to another block, shows beside that block from its first frames, not sliding in from the last one', back != null && back >= bar.top - 2 && back <= bar.bottom + 2, `its middle at ${back == null ? 'nothing' : Math.round(back)}, the task's line ${bar.top} to ${bar.bottom}`)
  }

  if (ONLY.includes('pointer-words')) {
    const L = await lanes()
    await run('the words’ left edge, down', 'words', ['grip and +'], down(L.words + 4))
    await run('the middle of the words, down', 'middle', ['grip and +'], down(L.middle))
    await run('the right margin, down', 'right', [], down(L.right))
    // The gap between every two blocks: the pointer brought to it, three stops across its height.
    await run('the gaps between blocks', 'words', [], async (S) => {
      const count = await h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).children.length, ED)
      for (let i = 0; i + 1 < count && Date.now() - started < BUDGET; i++) {
        const gap = await h.evaluate(([ED, i]) => {
          const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
          const a = ed.children[i], b = ed.children[i + 1]
          if (!a || !b) return null
          a.scrollIntoView({ block: 'center', behavior: 'instant' })
          const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
          return { top: ra.bottom, bottom: rb.top, x: ed.getBoundingClientRect().left + parseFloat(getComputedStyle(ed).paddingLeft) + 4 }
        }, [ED, i])
        if (!gap || gap.bottom - gap.top < 2) continue
        const mid = (gap.top + gap.bottom) / 2
        await frame()
        await walk(S, [mid - 8, mid - 4, mid, mid + 4, mid + 8].map((y) => ({ x: gap.x, y })))
      }
    })
  }

  if (ONLY.includes('pointer-columns')) {
    // The columns: across their first line and across their middle; down each column from above its top.
    await run('across and down the columns', 'columns', ['column grip'], async (S) => {
      await find({ kind: 'columns' }); await frame()
      const cols = await h.evaluate((ED) => [...document.querySelectorAll(`${ED} .mf-columns-row > .mf-column`)].map((one) => { const r = one.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }), ED)
      if (cols.length < 2) throw new Error(`the note has ${cols.length} column(s)`)
      const left = cols[0].left - 30, right = cols.at(-1).right + 30, top = Math.min(...cols.map((one) => one.top)), bottom = Math.max(...cols.map((one) => one.bottom))
      await walk(S, path({ x: left, y: top + 12 }, { x: right, y: top + 12 }))
      await walk(S, path({ x: right, y: (top + bottom) / 2 }, { x: left, y: (top + bottom) / 2 }))
      for (const col of cols) await walk(S, path({ x: (col.left + col.right) / 2, y: top - 24 }, { x: (col.left + col.right) / 2, y: bottom + 16 }))
    })
    const pictureWalk = async (S) => {
      const p = await find({ kind: 'image' }); await frame()
      const r = await h.evaluate((ED) => { const img = [...document.querySelectorAll(`${ED} img`)].find((one) => one.checkVisibility()); const b = img.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom } }, ED)
      if (!p || !r) throw new Error('no picture in the note')
      const cy = Math.min(Math.max((r.top + r.bottom) / 2, 120), 780)
      await walk(S, path({ x: r.left - 40, y: cy }, { x: r.right + 40, y: cy }))
      await walk(S, path({ x: (r.left + r.right) / 2, y: Math.max(r.top - 30, 60) }, { x: (r.left + r.right) / 2, y: Math.min(r.bottom + 30, 860) }))
    }
    await run('across and down the picture', 'picture', ['grip and +'], pictureWalk)
    // Clicked, as a person picks a picture: its toolbar comes up, and the same walk again under it.
    await run('across and down the picture once it is picked', 'picture', ['floating toolbar'], async (S) => {
      const p = await find({ kind: 'image' }); await frame()
      await h.mouse.click(p.x, Math.min(Math.max(p.y, 120), 780)); await wait(400)
      await pictureWalk(S)
      await h.keyboard.press('Escape'); await wait(200)
    })
    await run('across every row and down every column of the table', 'table', ['table row grip', 'table column grip'], async (S) => {
      await find({ words: 'Table words' }); await frame()
      const t = await h.evaluate((ED) => {
        const table = [...document.querySelectorAll(`${ED} table`)].find((one) => one.checkVisibility())
        const b = table.getBoundingClientRect()
        return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, rows: [...table.querySelectorAll('tr')].map((tr) => { const r = tr.getBoundingClientRect(); return (r.top + r.bottom) / 2 }), cols: [...(table.querySelector('tr')?.children ?? [])].map((td) => { const r = td.getBoundingClientRect(); return (r.left + r.right) / 2 }) }
      }, ED)
      for (const y of t.rows) await walk(S, path({ x: t.left - 40, y }, { x: t.right + 30, y }))
      for (const x of t.cols) await walk(S, path({ x, y: t.top - 30 }, { x, y: t.bottom + 30 }))
    })
    const rc = await find({ words: 'Right column words' })
    await reach('a column’s grip', { x: rc.x + 20, y: rc.y }, '.mf-column-grip', true)
    const tw = await find({ words: 'Table words' })
    await reach('the table’s row grip', { x: tw.x + 20, y: tw.y }, '.tiptap-table-grip.is-row', true)
  }

  if (ONLY.includes('pointer-look')) {
    check('the “Margin” look turned on by the note’s “…” › “Look” › “Margin”', await marginLook())
    check('“Line numbers” turned on by its switch in Settings, as the owner has them', await settingOn('Line numbers'))
    await shot('pointer-look-on')
    const L = await lanes(), G = await gripLane()
    await run('the Margin look’s column, down', 'margin', ['margin cue'], down(L.margin))
    await run('the Margin look’s column, up', 'margin', ['margin cue'], down(L.margin, { up: true }))
    await run('the grip and “+” column with the Margin look', 'grip', ['grip and +'], down(G.grip))
    await run('the words’ left edge with the Margin look', 'words', ['grip and +'], down(L.words + 4))
    const q = await find({ words: 'Quote words' })
    await reach('the grip beside the quote with the Margin look', { x: q.x + 20, y: q.y }, '[data-open] .tiptap-drag-handle-grip', true)
  }

  if (ONLY.includes('pointer-narrow')) {
    await c.size(1000, 800); await wait(800)
    await shot('pointer-narrow')
    const L = await lanes(), G = await gripLane()
    if (L.margin == null) console.log('NOTE  no margin room beside the page at 1000 wide: its sweep is left out')
    else await run('the margin room in a 1000 by 800 window, down', 'margin', ['margin cue'], down(L.margin))
    await run('the grip and “+” column in a 1000 by 800 window', 'grip', ['grip and +'], down(G.grip))
    await run('the words’ left edge in a 1000 by 800 window', 'words', ['grip and +'], down(L.words + 4))
    await run('the middle of the words in a 1000 by 800 window', 'middle', ['grip and +'], down(L.middle))
    const hd = await find({ words: 'Heading words' })
    await reach('the grip beside the heading in a 1000 by 800 window', { x: hd.x + 20, y: hd.y }, '[data-open] .tiptap-drag-handle-grip', true)
  }

  const left = sweeps.filter((one) => one.skipped).map((one) => one.name)
  check(`every sweep of ${ONLY.join(', ')} ran before the part's time ran out`, !left.length, left.length ? `did not finish: ${left.join('; ')}` : '')
  check('no page errors in the whole walk', !newErrors(0).length, newErrors(0).slice(0, 3).join(' / ').slice(0, 400))
} catch (error) {
  check('ran to the end', false, error.message.split('\n').slice(0, 3).join(' | '))
  await shot('pointer-stopped')
} finally {
  console.log(`NOTE  time: ${ONLY.join(',')} took ${Math.round((Date.now() - started) / 1000)}s`)
  await c.close()
}
done()
