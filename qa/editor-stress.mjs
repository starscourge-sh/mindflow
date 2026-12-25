// The editor stress walk: an everyday user builds one real note, then pushes every part of it (the owner, 17 Dec: "as
// soon as i start using notes as a normal user would, moving things around, converting things, opening context menu
// for related options and then using them it breaks or is not user friendly"; "i want to know that the editing
// experience was stressed in all possible ways and passed"). What they hit in one note: "…" › “Version history”
// stopped the window ("The editor view is not available"); a cut-out picture's right-click was the "Paragraph" menu
// and it showed a text cursor; "Cut out the subject" said nothing for seconds; a line dragged into a column showed no
// drop place; a line's margin note moved into a column stood on the column's words.
//
// Every part starts the same way, all through the screen: two pages made with Writing's "New", the second built with
// "/" (a heading, a line, a bulleted list with a nested item, a numbered list, a checklist, a quote, a callout, code, a
// table, a divider, a toggle, two columns with words in both, a picture pasted, a link typed, an @mention of the first
// page) and a margin note by ⌥⌘M. Then its own step:
//   build        1. every block made, as typed; 7. ⌘Z back to the empty page and ⇧⌘Z forward again, ⌘A ⌫ and the
//                copy pasted back, Vim on in Settings and a short edit (o, words, Esc, u); 8. closed and opened again
//   menus-text   2. right-click on the heading, the line, a bullet, the nested bullet, a numbered item, a task and the
//                quote: the menu's title names the kind, then EVERY row used one at a time
//   menus-blocks 2. the same on the callout, code, the table, the divider, the toggle, the columns, the link and the mention
//   move         3. each kind dragged by its grip to the end and back to the top; the margin-noted line and the
//                picture into a column and out; a line into the numbered list and the quote and out
//   turn-a       4. the line (with its margin note), the heading, the quote and the callout through every “Turn into”
//                target and back
//   turn-b       4. the same for the nested bullet, the numbered item, the task and the toggle
//   more         5. every row of the note's "…", “Version history” among them (opened, the slider moved, back to now,
//                then typed in), Look rows and Export
//   pictures     6. every row of the picture's right-click, the effects (cut out, painted, black and white) and the
//                caption among them; after the cut out, still a picture: "Picture" menu and a hand cursor over it
//   crowd        the sandbox's richest notes (the quotes with their credits in the margin, the creature's picture and
//                footnotes, Mnemosyne's stickers and columns), each line hovered, the margin clicked beside each and
//                Esc, lines dragged up, down, to the top and back, a picture by each half, two lines picked and carried,
//                Return after a quote and ⌫ after one, the window narrow and wide: nothing on anything, everything
//                beside its own line, nothing jumps, kept and saved (it says more where it runs)
// Every part but crowd ends with 8: the note closed and opened again holds what it held.
// After each row, drag or turn: the window has not stopped, no page error came, the note still holds its blocks (⌘Z
// puts it back as it was), and a row that takes time shows a working sign within 300 ms. A FAIL names the block kind
// and the row. A "/Turn into" row in the menus parts takes the first target only: the turn parts walk them all.
// The picture's rows are walked once, in the pictures part (the menus parts read its title only).
// Rows that leave the app are named in a LEFT line and not pressed: a save or open dialog ("Save a copy", Export's
// files), another app (the browser, the default app, Look Up, the iPhone), a sound ("Read it to me"), another window.
// Copy rows are pressed: under test the clipboard is the app's own stand-in (qa/pasteboard.mjs), never the Mac's.
// The seams that stay, each a stand-in for something outside the app: the picture comes in by a paste event carrying its
// bytes (qa/pasteboard.mjs), and a note is opened again by the main window's own "open this note" message (home:open),
// as a link or ⌘K opens it. The book is only read, never written behind the app's back.
//   QA_ONLY=<part>[,<part>]  (default: build). Each part is its own launch, well under 280 s:
//   qa/run-one.sh out-x editor-stress QA_ONLY=move
import { checks, until } from './harness.mjs'
import { newWritingNote, sandbox } from './sandbox-lib.mjs'
import { reachGrip } from './grip-lib.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { paste, pasteCopied, clearBoard, copiedTypes } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const ONLY = (process.env.QA_ONLY ?? 'build').split(',')
const SHOTS = process.env.QA_SHOTS ?? null
/**
 * QA_DEBUG=1: each carry of the crowd pass says what it met. At the press, what is under the pointer and its block, the
 * grip shown and the block it is beside, and what is picked; then the app's own steps (lib/block-carry.tsx `qaCarry`):
 * whether a carry began or what refused it, each place aimed at with the block nearest and the side chosen, and what the
 * let-go did. For finding a cause, never a check.
 */
const DEBUG = process.env.QA_DEBUG === '1'
const { check, done } = checks()
const started = Date.now()
const c = await sandbox({ width: 1440, height: 900 })
const { h, electron } = c
h.setDefaultTimeout(6000)
const wait = (ms) => h.waitForTimeout(ms)
const frame = () => h.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
const shot = async (name) => SHOTS && h.screenshot({ path: `${SHOTS}/stress-${name}.png` }).catch(() => {})
const type = (words) => h.keyboard.type(words, { delay: 8 })
const ED = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const TITLE = 'Stress walk'
const OTHER = 'Why Rome fell'

// --- reading the note, as a person sees it (ids the app makes for itself left out)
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
/** What the note holds, whatever its order: every run of words and every picture, rule and table. A move keeps it. */
const holdings = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  if (!ed) return 'NO EDITOR'
  const out = []
  ed.editor.state.doc.descendants((node) => {
    if (node.isTextblock) out.push(`${node.textContent}`)
    else if (node.isAtom || ['table', 'horizontalRule', 'image'].includes(node.type.name)) out.push(`<${node.type.name}>`)
    if (node.attrs?.margin) out.push(`margin:${node.attrs.margin}`)
    for (const mark of node.marks ?? []) if (mark.type.name === 'marginNote') out.push(`margin:${mark.attrs.margin}`)
  })
  return JSON.stringify(out.filter(Boolean).sort())
}, ED)
/** The top-level blocks, by kind and first words: "heading:Heading words". */
const outline = () => h.evaluate((ED) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  return ed ? ed.editor.getJSON().content.map((one) => `${one.type}:${JSON.stringify(one).match(/"text":"([^"]{0,18})/)?.[1] ?? ''}`) : []
}, ED)
const stopped = () => h.evaluate(() => document.querySelector('[data-broken]')?.textContent?.slice(0, 200) ?? '').catch(() => 'the window is gone')
const newErrors = (from) => c.errors.slice(from).filter((one) => /PAGEERROR|tiptap error|editor view is not available/i.test(one))
/** Menus, lists and dialogs still up (a tip or a notice is not one). */
const stillOpen = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], .tiptap-slash-menu, .tiptap-block-menu, [data-search-sheet]')]
  .filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 4 && one.getAttribute('data-state') !== 'closed')
  .map((one) => `${one.getAttribute('role') ?? one.className.toString().split(' ')[0]}:${one.textContent.trim().slice(0, 40)}`))
const putAway = async () => { for (let i = 0; i < 4 && (await stillOpen()).length; i++) { await h.keyboard.press('Escape'); await wait(120) } }

/** Where the block holding `words` (or the first block of `kind`) stands: its box and a place on its words. */
const find = (spec) => h.evaluate(([ED, spec]) => {
  const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
  if (!ed) return null
  const view = ed.editor.view
  let hit = null
  view.state.doc.descendants((node, pos) => {
    if (hit) return false
    // In the whole line, not one run of it: a margin note is tied to a word (18 Dec), which parts the line in runs.
    const at = spec.words && node.isTextblock ? node.textBetween(0, node.content.size, undefined, '\ufffc').indexOf(spec.words) : -1
    if (at >= 0) hit = { pos: pos + 1 + at, text: true }
    else if (!spec.words && node.type.name === spec.kind) hit = { pos, text: false }
    return !hit
  })
  if (!hit) return null
  const $pos = view.state.doc.resolve(hit.pos)
  const chain = []
  for (let d = 1; d <= $pos.depth; d++) chain.push($pos.node(d).type.name)
  const top = hit.text ? $pos.before(1) : hit.pos
  const dom = view.nodeDOM(hit.text ? top : hit.pos)
  // The words' own line brought into sight, never the middle of the block round them: a heading folded with the whole
  // note under it is taller than the window, and centred, its first line stood above the top.
  const inner = hit.text ? view.domAtPos(hit.pos).node : null
  ;((inner ? (inner.nodeType === 1 ? inner : inner.parentElement) : null) ?? (dom?.nodeType === 1 ? dom : dom?.parentElement))?.scrollIntoView({ block: 'center', behavior: 'instant' })
  const box = (dom?.nodeType === 1 ? dom : dom?.parentElement)?.getBoundingClientRect()
  // The block's own box for a kind; for words, the innermost block holding them.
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
  if (!at.empty) { await h.keyboard.press('End'); await h.keyboard.press('Enter'); await wait(60) }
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
/** ⌘Z until the note is as `before` was, at most `times`. Says what is still different, or null. */
const undoTo = async (before, times = 4) => {
  let left = diff(before, await snap())
  if (!left) return null
  await intoNote()
  let first = null
  for (let i = 0; i < times && left; i++) { await h.keyboard.press('Meta+z'); await wait(120); left = diff(before, await snap()); if (i === 0 && (first = left) && !left.includes('NO EDITOR') && before !== 'NO EDITOR') { const now = await snap(); if (now === 'NO EDITOR') continue; const A = JSON.parse(before).content ?? [], B = JSON.parse(now).content ?? []; const at = A.findIndex((one, j) => JSON.stringify(one) !== JSON.stringify(B[j])); console.log('FIRSTDIFF', JSON.stringify(A[at]), '|||', JSON.stringify(B[at])) } }
  return left && `${left} (after the first ⌘Z: ${first})`
}

// --- opening the note
let noteId = null, otherId = null
const openIt = async (id, words) => {
  await c.send('capture', id)
  await h.waitForFunction(([ED, words]) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor?.state.doc.textContent.includes(words), [ED, words], { timeout: 8000 })
  await frame()
}
const newPage = (title) => newWritingNote(h, title)
const slash = async (name) => { await type(`/${name}`); await wait(300); await h.keyboard.press('Enter'); await wait(300) }

/** Step 1: the note, built as a person writes one. Every part starts here. */
async function build() {
  otherId = await newPage(OTHER)
  await type('Decline came from within.'); await wait(400)
  noteId = await newPage(TITLE)
  check('1. two pages made with Writing’s “New”', !!otherId && !!noteId && otherId !== noteId, JSON.stringify({ otherId, noteId }))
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
  await type(`Mention words @${OTHER.slice(0, 8)}`); await wait(800); await shot('mention-menu'); await h.keyboard.press('Enter'); await wait(300); await nextLine()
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
  const facts = await h.evaluate((ED) => {
    const doc = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc
    const seen = new Set()
    let margin = null, nested = false, link = false, mention = false, columns = 0
    doc.descendants((node, pos) => {
      seen.add(node.type.name)
      if (node.isTextblock) node.forEach((run) => { for (const mark of run.marks) if (mark.type.name === 'marginNote') margin = { on: node.textContent.slice(0, 20), word: run.text, note: String(mark.attrs.margin) } })
      if (node.type.name === 'listItem' && node.childCount > 1 && node.textContent.includes('Nested words')) nested = true
      if (node.type.name === 'column' && node.textContent.trim()) columns++
      if (node.isText && node.marks.some((m) => m.type.name === 'link')) link = true
      if (node.type.name === 'noteLink' || node.marks?.some((m) => m.type.name === 'noteLink')) mention = true
    })
    return { kinds: [...seen], margin, nested, link, mention, columns }
  }, ED)
  const want = ['heading', 'paragraph', 'bulletList', 'orderedList', 'taskList', 'blockquote', 'callout', 'codeBlock', 'table', 'horizontalRule', 'details', 'columns', 'image']
  const missing = want.filter((one) => !facts.kinds.includes(one))
  check('1. the note typed with "/" holds every kind of block', missing.length === 0, `missing: ${missing.join(', ') || 'none'}; made ${JSON.stringify(made)}`)
  check('1. the bullet holds its nested item, both columns hold words', facts.nested && facts.columns === 2, JSON.stringify({ nested: facts.nested, columns: facts.columns }))
  check('1. the link typed became a link, the @mention a link to the other page', facts.link && facts.mention, JSON.stringify({ link: facts.link, mention: facts.mention }))
  check('1. ⌥⌘M put a margin note on the line, its words kept', facts.margin?.note?.includes('Margin words') && facts.margin.on.startsWith('Paragraph words') && facts.margin.word === 'Paragraph', JSON.stringify(facts.margin))
  await shot('built')
}

/** Step 8: closed (the other page opened in its place) and opened again: everything still there. */
async function reopened(part) {
  await intoNote()
  await wait(700)
  const was = await snap()
  await openIt(otherId, 'Decline came')
  await openIt(noteId, 'Plain words')
  await wait(300)
  const now = await snap()
  check(`8. ${part}: closed and opened again, the note holds everything it held`, !diff(was, now), diff(was, now))
}

// --- one row, or one action, and what it must leave
/** Something a person sees: the note changed, a notice, a dialog, a working sign, a field asking for words, a menu, the page. */
const watchSign = () => h.evaluate((ED) => {
  const sig = () => {
    const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
    const doc = ed?.editor ? JSON.stringify(ed.editor.state.doc.toJSON(), (key, value) => (key === 'blockId' ? undefined : value)) : 'NO EDITOR'
    const shown = (q) => [...document.querySelectorAll(q)].filter((one) => one.checkVisibility({ opacityProperty: true }) && one.getBoundingClientRect().width > 0).length
    const toasts = [...document.querySelectorAll('[data-toast]')].filter((one) => one.getBoundingClientRect().width).map((one) => one.textContent).join('|')
    const a = document.activeElement
    const field = a && a !== ed && !a.closest('.tiptap-block-menu') && a.matches('input, textarea, [contenteditable="true"]') ? a.className.toString().slice(0, 30) : ''
    return JSON.stringify([doc, toasts, field, shown('[role="dialog"]'), shown('[role="status"], .mf-orb-pill, [aria-busy="true"]'), shown('[role="listbox"], .tiptap-slash-menu, [data-search-sheet], [data-ask], [data-link-editor]'), [...document.querySelectorAll('[data-page]')].filter((one) => one.checkVisibility()).map((one) => one.getAttribute('data-page')).join(),
      // A look chosen shows on the page itself: the note's own marks and the window's.
      [...(document.querySelector('[data-open]')?.attributes ?? [])].map((one) => `${one.name}=${one.value}`).join(' '), document.documentElement.className, JSON.stringify(document.documentElement.dataset)])
  }
  const base = sig()
  const w = (window.__sign = { at: null, clicked: null })
  addEventListener('click', () => { w.clicked ??= performance.now() }, { capture: true, once: true })
  const t0 = performance.now()
  const tick = () => {
    if (w.at !== null || performance.now() - t0 > 25000) return
    if (sig() !== base) w.at = performance.now()
    else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}, ED)
/** Milliseconds from the click to the first thing seen, waiting at most `cap`; null if nothing came. */
const signAfter = async (cap) => {
  const t = Date.now()
  for (;;) {
    const s = await h.evaluate(() => window.__sign)
    if (s?.at != null) return Math.max(0, Math.round(s.at - (s.clicked ?? s.at)))
    if (Date.now() - t > cap) return null
    await wait(40)
  }
}

/**
 * After any action: the window still runs, no page error, menus put away, and the note as it was once ⌘Z has taken
 * the action back (`keep`: the action is meant to stay, the note is only read for its editor). Returns the problems.
 */
const after = async (before, errorsAt, { keep = false } = {}) => {
  const problems = []
  await putAway()
  const broke = await stopped()
  if (broke) problems.push(`the window stopped: ${broke}`)
  const errors = newErrors(errorsAt)
  if (errors.length) problems.push(`errors: ${errors.slice(0, 2).join(' / ').slice(0, 300)}`)
  if (!keep) {
    const left = await undoTo(before)
    if (left) problems.push(`⌘Z left the note changed: ${left}`)
  } else if ((await snap()) === 'NO EDITOR') problems.push('the note\'s editor is gone')
  return problems
}

const MENU = '.tiptap-block-menu[data-state="open"]:not(.tiptap-block-menu-sub)'
const SUB = '.tiptap-block-menu-sub[data-state="open"]'
/** The block's right-click menu, opened as a person opens it: the right button on its words (or on it). */
const rightClick = async (spec) => {
  await putAway()
  const at = await find(spec)
  if (!at) throw new Error(`no ${spec.words ? `“${spec.words}”` : spec.kind} in the note`)
  await frame()
  const again = await find(spec)
  const point = spec.at ? await spec.at(again) : again
  await h.mouse.click(point.x, point.y, { button: 'right' })
  await h.locator(MENU).first().waitFor({ timeout: 3000 }).catch(async () => { await shot(`no-menu-${(spec.words ?? spec.kind ?? '').slice(0, 12)}`.replace(/\W+/g, '-')); throw new Error(`no menu came on the right-click; open: ${JSON.stringify(await stillOpen())}; at ${Math.round(point.x)},${Math.round(point.y)} of ${await h.evaluate(() => `${innerWidth}x${innerHeight}`)}; under it: ${await h.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return el ? `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} in ${el.parentElement?.tagName.toLowerCase()}.${[...(el.parentElement?.classList ?? [])].join('.')}` : 'nothing' }, [point.x, point.y])}`) })
  await frame()
  // It hangs from the spot pressed and stands whole in the window: the grip, on its way to the block, carried the menu
  // off above the window's top (22 Dec).
  const off = await h.evaluate(([MENU, x, y]) => { const r = document.querySelector(MENU)?.getBoundingClientRect(); return !r || (r.top >= 0 && r.bottom <= innerHeight && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 12) ? '' : `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)} for a press at ${Math.round(x)},${Math.round(y)}` }, [MENU, point.x, point.y])
  if (off) throw new Error(`the menu stands away from the press: ${off}`)
}
const menuTitle = () => h.evaluate((MENU) => {
  const menu = document.querySelector(MENU)
  return { kind: menu?.querySelector('[data-kind-heading]')?.getAttribute('data-kind-heading') ?? null, clicked: [...(menu?.querySelectorAll('[data-clicked-group]') ?? [])].map((one) => one.getAttribute('data-clicked-group')) }
}, MENU)
/** The menu's rows, in order: name and whether it opens a list of its own. */
const menuRows = (q = MENU) => h.evaluate((q) => [...document.querySelector(q)?.querySelectorAll('[role^="menuitem"]') ?? []]
  .filter((one) => one.checkVisibility())
  .map((one) => ({ name: (one.querySelector('.tiptap-slash-menu-title')?.textContent ?? one.textContent).trim(), nest: one.getAttribute('aria-haspopup') === 'menu' }))
  .filter((one) => one.name), q)
const rowIn = (q, name) => h.locator(`${q} [role^="menuitem"]`).filter({ has: h.locator('.tiptap-slash-menu-title', { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).first()

// Rows that leave the app: a dialog, another app, a sound, another window, a page of its own. Named, never pressed.
const LEAVES = /^(Read|Board view|Save a copy|Download|Open in the default app|Open in the browser|Look Up|From your iPhone…|Read it to me|Transcribe|Open in a new window|Stick on the desktop|Save as .*|Open in the reader|Open in the reader to the side|Open its card|Open|Open to the side|Open in a new tab|Play from start|Fix this line)$/
const COPIES = /^(Copy|Copy image|Copy link|Copy link to block|Copy as synced|Copy title|Copy address)$/

/**
 * One row of a block's right-click, used as a person uses it, then the checks. `sub`: a row in the list it opens
 * (Turn into's target, a colour). A field it asks for words is answered; "Move to…" sends the block to the other page.
 */
async function useRow(kind, spec, row, { sub = null, slow = 4000, keep = false, step = '2.' } = {}) {
  const label = `${step} ${kind} › “${row}”${sub ? ` › “${sub}”` : ''}`
  const errorsAt = c.errors.length
  const before = await snap()
  const problems = []
  try {
    await rightClick(spec)
    const copying = COPIES.test(row)
    if (copying) await clearBoard(electron)
    let target = rowIn(MENU, row)
    if (sub) {
      await target.hover(); await wait(300)
      target = sub === 'colour' ? h.locator('.tiptap-block-colors button').first() : sub === 'background' ? h.locator('.tiptap-block-colors [data-background="yellow"]').first() : rowIn(SUB, sub)
    }
    await watchSign()
    const t = Date.now()
    await target.click({ timeout: 3000 }).catch(async (error) => { throw new Error(`${error.message.split('\n')[0]}; open then: ${JSON.stringify(await menuRows().catch(() => 'none'))}`) })
    if (copying) {
      let took = null
      while (Date.now() - t < 2000) { if ((await copiedTypes(electron)).length) { took = Date.now() - t; break } await wait(40) }
      if (took === null) problems.push('nothing was copied')
    } else {
      const took = await signAfter(slow)
      if (took === null) problems.push(`nothing showed in ${slow / 1000} s: no change, notice, dialog or working sign`)
      else if (took > 300) problems.push(`no working sign within 300 ms: the first thing showed after ${took} ms`)
    }
    await wait(250)
    if (row === 'Move to…') {
      await type(OTHER); await wait(600); await h.keyboard.press('Enter'); await wait(600)
    } else if (await h.evaluate((ED) => { const a = document.activeElement; const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()); return !!a && a !== ed && !a.closest('.tiptap-block-menu') && a.matches('input, textarea, [contenteditable="true"]') }, ED)) {
      // A caption, a margin note, a link's address: answered as a person would.
      await type('a word'); await h.keyboard.press('Enter'); await wait(200)
    }
  } catch (error) {
    problems.push(`could not do it: ${error.message.split('\n')[0]}`)
  }
  problems.push(...(await after(before, errorsAt, { keep })))
  if (problems.length) await shot(`${kind}-${row}`.replace(/\W+/g, '-'))
  check(`${label}: still runs, no error, ${keep ? 'the note still there' : '⌘Z puts the note back'}, a sign within 300 ms`, problems.length === 0, problems.join(' || '))
}

/** Every row of one block's right-click, after its title. `skip`: rows walked elsewhere. */
async function everyRow(kind, spec, title, { skip = null, step = '2.' } = {}) {
  let rows = []
  try {
    await rightClick(spec)
    const seen = await menuTitle()
    const named = typeof title === 'string' ? seen.clicked.includes(title) : title.test(seen.kind ?? '')
    check(`${step} ${kind}: the right-click menu is titled for it`, named, JSON.stringify(seen))
    rows = await menuRows()
  } catch (error) { check(`${step} ${kind}: a right-click opens its menu`, false, error.message.split('\n')[0]) }
  await putAway()
  console.log('ROWS', kind, JSON.stringify(rows.map((one) => one.name)))
  if (skip === 'all') return
  for (const { name, nest } of rows) {
    if (skip?.test(name)) continue
    if (LEAVES.test(name)) { console.log(`LEFT ${kind} › “${name}”: leaves the app`); continue }
    if (!nest) { await useRow(kind, spec, name, { step }); continue }
    if (/^Colou?r$/.test(name)) { await useRow(kind, spec, name, { sub: 'colour', step }); await useRow(kind, spec, name, { sub: 'background', step }); continue }
    // A list of its own: each of its rows; Turn into's first only (the turn parts walk every target). A row in it that
    // opens a list of its own again (“Turn into” under a mention's “Paragraph ›”) is walked on the line itself.
    let inner = []
    try { await rightClick(spec); await rowIn(MENU, name).hover(); await h.locator(SUB).first().waitFor({ timeout: 2000 }); inner = (await menuRows(SUB)).filter((one) => !one.nest).map((one) => one.name) } catch (error) { check(`${step} ${kind} › “${name}” opens its list`, false, error.message.split('\n')[0]) }
    await putAway()
    if (name === 'Turn into') inner = inner.filter((one) => !title.test?.(one)).slice(0, 1)
    for (const one of inner) {
      if (skip?.test(one)) continue
      if (LEAVES.test(one)) { console.log(`LEFT ${kind} › “${name}” › “${one}”: leaves the app`); continue }
      await useRow(kind, spec, name, { sub: one, step })
    }
  }
}

// --- step 3: drags by the grip
/** Where the page stands: as a place is chosen and as the block is let go, a page that moved under a held block puts it elsewhere. */
const stands = () => h.evaluate((ED) => { const page = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).getBoundingClientRect(); return { top: Math.round(page.top), tall: Math.round(page.height), offer: document.querySelector('[data-note-offer]')?.dataset.noteOffer ?? '' } }, ED)
/** Pointed at, the block's grip; held, carried to `to` (a point), let go. Says whether a drop place showed on the way. */
async function carry(spec, to, again = true) {
  const from = await find(spec)
  if (!from) throw new Error(`no ${spec.words ?? spec.kind} to carry`)
  // One offer giving way to another (the tag's under the words, the name's over them) moves the page for a third of a
  // second, a second after a drop: a person waits until it stands before aiming (25 Dec).
  for (let was = null, still = 0, i = 0; still < 6 && i < 60; i++) { const { top, tall } = await stands(); still = was === `${top}|${tall}` ? still + 1 : 0; was = `${top}|${tall}`; await wait(40) }
  const at = await find(spec)
  const stood = (await stands()).top
  const point = spec.at ? await spec.at(at) : spec.words ? { x: at.x + 20, y: at.y } : { x: (at.left + at.right) / 2, y: at.top + Math.min(12, (at.bottom - at.top) / 2) }
  await h.mouse.move(point.x, point.y, { steps: 3 })
  const band = { top: (at.line?.top ?? at.top) - 10, bottom: (spec.words ? at.line?.bottom : at.bottom) + 10 }
  // Where it settles beside its block, never mid-glide (qa/grip-lib.mjs says why).
  // The page moved meanwhile (an offer under the note gone, 25 Dec): the grip stands beside its line, 70 px from where it was looked for.
  const reached = await reachGrip(h, { top: band.top - 30, bottom: band.bottom + 30 }).catch((error) => error)
  if (reached instanceof Error) { if (again && (await stands()).top !== stood) return carry(spec, to, false); throw reached }
  const { x: sx, y: sy } = reached
  await wait(80)
  // An offer that comes to the note (or goes) as the hand is on its way moves the page: the grip is not where it was
  // seen, so a person looks for it again before pressing. Once it is in the hand, nothing may move it (carry.page).
  if (again && (await stands()).top !== stood) return carry(spec, to, false)
  await h.mouse.down()
  // Moved between the look and the press: nothing is in the hand yet, so it is let go and looked for again.
  if (again && (await stands()).top !== stood) { await h.mouse.up(); await wait(200); return carry(spec, to, false) }
  const target = await to()
  const chosen = await stands()
  let sign = false
  for (let i = 1; i <= 12; i++) {
    await h.mouse.move(sx + ((target.x - sx) * i) / 12, sy + ((target.y - sy) * i) / 12, { steps: 2 }); await wait(30)
    if (i >= 9 && !sign) sign = await h.evaluate(() => [...document.querySelectorAll('.prosemirror-dropcursor-block, .prosemirror-dropcursor-inline, [data-drop-line], [data-drop-room], .mf-column-drop, .mf-drop-beside')].some((one) => { const r = one.getBoundingClientRect(); return (r.width > 1 || r.height > 1) && one.checkVisibility({ opacityProperty: true }) || one.classList.contains('mf-drop-beside') }))
  }
  // Held a moment where it will land, as a person does before letting go: the room opens once the blocks have made way.
  await wait(450)
  if (!sign) sign = await h.evaluate(() => [...document.querySelectorAll('.prosemirror-dropcursor-block, .prosemirror-dropcursor-inline, [data-drop-line], [data-drop-room], .mf-column-drop, .mf-drop-beside')].some((one) => { const r = one.getBoundingClientRect(); return (r.width > 1 || r.height > 1) && one.checkVisibility({ opacityProperty: true }) }))
  if (!sign) { await shot(`drag-nosign-${(spec.words ?? spec.kind).slice(0, 12)}`.replace(/\W+/g, '-')) }
  carry.page = { chosen, letGo: await stands() }
  await h.mouse.up(); await wait(350)
  return sign
}
/**
 * A place just above (`'above'`) or below (`'below'`) the block found by `spec`, on its words' side. `left`: held left
 * of its words, as a hand that takes the grip and goes straight up or down holds it: beside a quote, a callout or a
 * toggle that is after it, where over the words it goes in (block-carry.tsx, 18 Dec).
 */
const beside = (spec, side, { left = false } = {}) => async () => {
  const b = await find(spec)
  const top = b.line && spec.words ? b.line.top : b.top, bottom = b.line && spec.words ? b.line.bottom : b.bottom
  const tall = bottom - top
  return { x: left ? b.left - 8 : b.left + 40, y: side === 'above' ? top + Math.min(6, tall / 4) : bottom - Math.min(6, tall / 4) }
}
/** A drag and its checks: the block landed as `landed(place)` says, nothing doubled or lost, a drop place showed. */
async function move(label, spec, to, landed, { margin = false, then = spec } = {}) {
  const errorsAt = c.errors.length
  const had = await holdings()
  const problems = []
  try {
    const sign = await carry(spec, to)
    if (!sign) problems.push('no drop line or area showed while carrying')
    // Found again by `then`: what it is once it lands (a column out of its row is its words, the row gone).
    const now = await find(then)
    if (!now) problems.push('the block is gone')
    else if (!(await landed(now))) problems.push(`not where it was dropped: it stands in ${now.chain.join(' › ')} at block ${now.index}; the page as the place was chosen, then as it was let go: ${JSON.stringify(carry.page)}`)
    const has = await holdings()
    if (has !== had) problems.push(`something doubled or lost: was ${had.length} chars of holdings, now ${has.length}`)
    // The line numbers, once it has landed: in order down the page, none on another (they stacked, 17 over 16).
    await wait(700)
    const numbers = await h.evaluate(() => [...document.querySelectorAll('[data-open] .mf-lines > .mf-line')].filter((one) => one.checkVisibility() && one.textContent.trim()).map((one) => ({ n: Number(one.textContent.trim()), top: one.getBoundingClientRect().top })))
    const wrong = numbers.filter((one, i) => i > 0 && (one.n !== numbers[i - 1].n + 1 || one.top < numbers[i - 1].top + 8))
    if (wrong.length) problems.push(`line numbers out of order or on each other: ${wrong.slice(0, 3).map((one) => one.n).join(', ')}`)
    if (margin) {
      await h.mouse.move(5, 5); await wait(300); const over = await marginOverWords(); if (over.length) problems.push(`a margin note over words: ${over.slice(0, 2).join('; ')}`)
      // Side by side, the line keeps its note but it is not drawn; on its own line again, it is (the owner, 17 Dec).
      const seen = await h.evaluate((ED) => {
        const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
        let kept = 0, inColumn = false
        ed.editor.state.doc.descendants((node, pos) => { if (node.attrs?.margin || node.marks?.some((one) => one.type.name === 'marginNote')) { kept++; const $p = ed.editor.state.doc.resolve(pos); for (let d = $p.depth; d >= 0; d--) if ($p.node(d).type.name === 'column') inColumn = true } })
        const drawn = [...ed.querySelectorAll('.mf-margin-note')].filter((one) => one.checkVisibility()).length
        return { kept, inColumn, drawn }
      }, ED)
      if (!seen.kept) problems.push('the margin note was lost')
      else if (seen.inColumn && seen.drawn) problems.push('the margin note is drawn beside a block in a column')
      else if (!seen.inColumn && !seen.drawn) problems.push('the margin note did not come back on its own line')
    }
  } catch (error) { problems.push(`could not do it: ${error.message.split('\n')[0]}`) }
  await putAway()
  const broke = await stopped()
  if (broke) problems.push(`the window stopped: ${broke}`)
  const errors = newErrors(errorsAt)
  if (errors.length) problems.push(`errors: ${errors.slice(0, 2).join(' / ').slice(0, 300)}`)
  if (problems.length) await shot(`move-${label}`.replace(/\W+/g, '-').slice(0, 60))
  // The note's outline after each drag, so the first drag that does harm is named in the log.
  console.log('OUTLINE', label, '|', await h.evaluate((ED) => { const out = []; [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor.state.doc.forEach((node) => { const kids = []; node.forEach((one) => kids.push(`${one.type.name}:${one.textContent.slice(0, 14)}`)); out.push(`${node.type.name}[${kids.join(',')}]`) }); return out.join(' ') }, ED).catch(() => 'none'))
  check(`3. ${label}: lands where dropped, a drop place showed, nothing doubled or lost`, problems.length === 0, problems.join(' || '))
}

// The kinds of block, and how each is found and named.
const KINDS = {
  heading: { spec: { words: 'Heading words' }, title: /^Heading/, back: 'Heading 2' },
  line: { spec: { words: 'Paragraph words' }, title: /^Paragraph$/, back: 'Text' },
  bullet: { spec: { words: 'Bullet words' }, title: /^(List item|List|Bulleted list)$/, back: 'Bulleted list' },
  'nested bullet': { spec: { words: 'Nested words' }, title: /^(List item|List|Bulleted list)$/, back: 'Bulleted list' },
  'numbered item': { spec: { words: 'Numbered words' }, title: /^(List item|Numbered list)$/, back: 'Numbered list' },
  task: { spec: { words: 'Task words' }, title: /^Task/, back: 'Checklist' },
  quote: { spec: { words: 'Quote words' }, title: /^Quote$/, back: 'Quote' },
  callout: { spec: { words: 'Callout words' }, title: /^Callout$/, back: 'Callout' },
  code: { spec: { words: 'code_words' }, title: /^Code$/ },
  table: { spec: { words: 'Table words' }, title: /^Table$/ },
  divider: { spec: { kind: 'horizontalRule' }, title: /^Divider$/ },
  toggle: { spec: { words: 'Toggle words' }, title: /^Toggle$/, back: 'Toggle' },
  // Pointed at in the gap between the two columns: on a column's words is that line's menu.
  columns: { spec: { kind: 'columns', at: async () => h.evaluate((ED) => { const cols = [...document.querySelectorAll(`${ED} .mf-columns-row > .mf-column`)].map((one) => one.getBoundingClientRect()); return { x: (cols[0].right + cols[1].left) / 2, y: cols[0].top + 8 } }, ED) }, title: /^Columns$/ },
  picture: { spec: { kind: 'image' }, title: /^Picture$/ },
  link: { spec: { words: 'example.org' }, title: 'web' },
  mention: { spec: { kind: 'noteLink' }, title: 'note' },
}

try {
  // The sweep and the crowd part read the book as it is (with +owner, the owner's own): no stress note is written into it first.
  if (!ONLY.every((one) => one === 'break-sweep' || one === 'crowd')) await build()
  if (ONLY.includes('build')) {
    // 7. Keys. ⌘Z all the way back to the empty page, ⇧⌘Z all the way forward: the note as built.
    const built = await snap()
    await intoNote()
    let presses = 0
    const empty = () => h.evaluate((ED) => { const doc = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc; return doc.textContent === '' && doc.childCount <= 1 && !doc.firstChild?.attrs?.margin }, ED)
    while (presses < 500 && !(await empty())) { for (let i = 0; i < 10; i++) await h.keyboard.press('Meta+z'); presses += 10; await wait(40) }
    const leftOver = (await outline()).join(' | ')
    check('7. ⌘Z goes back through everything to the empty page', await empty(), `after ${presses} presses still: ${leftOver.slice(0, 300)}`)
    let ahead = 0
    while (ahead < 520 && diff(built, await snap())) { for (let i = 0; i < 10; i++) await h.keyboard.press('Meta+Shift+z'); ahead += 10; await wait(40) }
    check('7. ⇧⌘Z comes forward again to the note as built', !diff(built, await snap()), diff(built, await snap()))
    // ⌘A, ⌘C, ⌫: an empty page; the copy pasted back: every word, the picture and the margin note again.
    await intoNote()
    await clearBoard(electron)
    // Each ⌘A picks the next range round the caret (line, block, list, section, the whole note), as Obsidian's does.
    for (let i = 0; i < 8; i++) {
      await h.keyboard.press('Meta+a'); await wait(60)
      const whole = await h.evaluate((ED) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor; const { from, to } = ed.state.selection; return to - from >= ed.state.doc.content.size - 2 }, ED)
      if (whole) break
    }
    await h.keyboard.press('Meta+c'); await wait(200)
    await h.keyboard.press('Backspace'); await wait(200)
    const cleared = await h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc.textContent, ED)
    check('7. ⌘A pressed till the whole note is picked, then ⌫, empties the page', cleared === '', cleared.slice(0, 120))
    await pasteCopied(electron, h); await wait(800)
    const back = await holdings()
    const words = ['Heading words', 'Paragraph words', 'Nested words', 'Numbered words', 'Task words', 'Quote words', 'Callout words', 'code_words', 'Table words', 'Toggle words', 'Left column words', 'Right column words', 'Link words', 'Plain words']
    const lost = words.filter((one) => !back.includes(one))
    check('7. what ⌘C took, pasted back, has every block’s words, the picture and the rule', lost.length === 0 && back.includes('<image>') && back.includes('<horizontalRule>'), `lost: ${lost.join(', ') || 'none'}; picture ${back.includes('<image>')}, rule ${back.includes('<horizontalRule>')}`)
    // Back to the note as built, the way a person would after a paste they do not want: ⌘Z.
    await intoNote()
    for (let i = 0; i < 6 && diff(built, await snap()); i++) { await h.keyboard.press('Meta+z'); await wait(120) }
    check('7. ⌘Z after the paste and the ⌫ puts the note back as built', !diff(built, await snap()), diff(built, await snap()))
    // Vim on, in Settings, by its switch; then a short edit as a Vim user makes it: o, words, Esc; u takes it back.
    await h.keyboard.press('Meta+k'); await wait(400); await type('Settings'); await wait(400); await h.keyboard.press('Enter'); await wait(1000)
    const field = h.locator('[data-page] input[placeholder^="Search"], input[placeholder="Search..."], input[placeholder="Search…"]').last()
    await field.click(); await h.keyboard.press('Meta+a'); await type('Vim keys'); await wait(400)
    const vim = h.locator('[data-setting-title="Vim keys"] [role="switch"]').first()
    await vim.scrollIntoViewIfNeeded()
    if ((await vim.getAttribute('aria-checked')) !== 'true') await vim.click()
    await wait(250)
    check('7. Vim keys turned on by its switch in Settings', (await vim.getAttribute('aria-checked')) === 'true')
    await openIt(noteId, 'Plain words')
    await intoNote()
    const mode = () => h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.getAttribute('data-vim-mode'), ED)
    if ((await mode()) === 'insert') { await h.keyboard.press('Escape'); await frame() }
    const beforeVim = await snap()
    await h.keyboard.press('o'); await frame(); await type('vim words here'); await h.keyboard.press('Escape'); await wait(200)
    const typed = (await snap()).includes('vim words here')
    await h.keyboard.press('u'); await wait(250)
    check('7. with Vim on: o, words and Esc write a line; u takes it back', typed && !diff(beforeVim, await snap()), JSON.stringify({ typed, mode: await mode(), left: diff(beforeVim, await snap()) }))
    await reopened('build')
  }

  if (ONLY.includes('menus-text')) {
    for (const kind of ['heading', 'line', 'bullet', 'nested bullet', 'numbered item', 'task', 'quote']) await everyRow(kind, KINDS[kind].spec, KINDS[kind].title)
    // The picture's title only: its rows are the pictures part's.
    await everyRow('picture', KINDS.picture.spec, KINDS.picture.title, { skip: 'all' })
    await reopened('menus-text')
  }

  if (ONLY.includes('menus-blocks')) {
    for (const kind of ['callout', 'code', 'table', 'divider', 'toggle', 'columns', 'link', 'mention']) await everyRow(kind, KINDS[kind].spec, KINDS[kind].title)
    await reopened('menus-blocks')
  }

  if (ONLY.includes('move')) {
    const PLAIN = { words: 'Plain words' }
    // Every offer that comes to the note while its blocks are carried, for the check at the end.
    await h.evaluate(() => {
      const seen = window.__offers = []
      window.__offersWatch = setInterval(() => { const kind = document.querySelector('[data-note-offer]')?.dataset.noteOffer ?? ''; if (kind !== (seen.at(-1)?.kind ?? '')) seen.push({ kind, at: Math.round(performance.now()) }) }, 40)
    })
    // Over the note's first block, whatever it is now, held left of its words: over a quote's words is into the quote.
    const overFirst = async () => h.evaluate((ED) => {
      const view = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.view
      const dom = view.nodeDOM(0)
      dom?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
      const r = dom.getBoundingClientRect()
      return { x: r.left - 8, y: r.top + Math.min(6, r.height / 4) }
    }, ED)
    // Each kind to the end (right under the last line of words) and back to the top (over the first block).
    // Columns are carried one column at a time, by a column's own grip (the last step below), never as a row: so they
    // stay a row for the steps into a column.
    const order = ['heading', 'line', 'bullet', 'numbered item', 'task', 'quote', 'callout', 'code', 'table', 'divider', 'toggle', 'picture']
    for (const kind of order) {
      const { spec } = KINDS[kind]
      await move(`${kind} dragged under the last line`, spec, beside(PLAIN, 'below'), async (b) => { const plain = await find(PLAIN); return !!plain && b.index === plain.index + 1 }, { margin: kind === 'line' })
      await move(`${kind} dragged over the first block`, spec, overFirst, (b) => b.index === 0 && (kind === 'quote' || b.chain[0] !== 'blockquote'), { margin: kind === 'line' })
    }
    // The line with a margin note into the first column and out; the picture into the second and out.
    const inColumn = (b) => b.chain.includes('column')
    const out = (b) => !b.chain.some((one) => ['column', 'columns', 'blockquote', 'orderedList', 'bulletList', 'callout'].includes(one))
    await move('the line with a margin note dragged into the first column', KINDS.line.spec, beside({ words: 'Left column words' }, 'below'), inColumn, { margin: true })
    await move('the line with a margin note dragged out of the column to the top', KINDS.line.spec, beside({ words: 'Heading words' }, 'above'), out, { margin: true })
    await move('the picture dragged into the second column', KINDS.picture.spec, beside({ words: 'Right column words' }, 'below'), inColumn)
    await move('the picture dragged out of the column, under the last line', KINDS.picture.spec, beside({ words: 'Plain words' }, 'below'), out)
    // A plain line into the numbered list and out; into the quote and out.
    // Every block keeps its kind wherever it lands: a line let go between two numbered items stays a line, the list
    // parted round it, as Notion does.
    await move('a line dragged in between two numbered items', { words: 'Plain words' }, beside({ words: 'Numbered words' }, 'below'), async (b) => { const n = await find({ words: 'Numbered words' }); return !b.chain.includes('orderedList') && !!n && b.index === n.index + 1 })
    // In the list it is one of its items, and carried out it stays one, in a list of its own, as an item does.
    const justAbove = (words) => async (b) => { const next = await find({ words }); return !!next && b.index === next.index - 1 }
    await move('the line dragged back, above the line with a margin note', { words: 'Plain words' }, beside({ words: 'Paragraph words' }, 'above'), justAbove('Paragraph words'))
    // Held left of a quote's words, a line let go under it stands under it; held over them, it goes in as its last line.
    await move('a line dragged under the quote', { words: 'Link words' }, beside({ words: 'Quote words' }, 'below', { left: true }), async (b) => { const q = await find({ words: 'Quote words' }); return !b.chain.includes('blockquote') && !!q && b.index === q.index + 1 })
    await move('the line dragged into the quote, over its words', { words: 'Link words' }, beside({ words: 'Quote words' }, 'below'), (b) => b.chain[0] === 'blockquote')
    await move('the line dragged back up, above the line with a margin note', { words: 'Link words' }, beside({ words: 'Paragraph words' }, 'above'), justAbove('Paragraph words'))
    // A column's grip carries that column out of its row, under the last line: its words stand there, the other
    // column's words stay where the row was, and nothing is lost.
    await move('the left column carried out of its row by its grip, under the last line', KINDS.columns.spec, beside({ words: 'Plain words' }, 'below'), async () => {
      const left = await find({ words: 'Left column words' }), right = await find({ words: 'Right column words' }), plain = await find({ words: 'Plain words' })
      return !!left && !!right && !!plain && left.index > plain.index
    }, { then: { words: 'Left column words' } })
    await shot('moved')
    // No word changed, only places: “Name it…”, over the words, taking the place of “Tag it…”, under them, slid the page
    // for a third of a second as a hand reached for a line (25 Dec).
    const offers = await h.evaluate(() => { clearInterval(window.__offersWatch); return window.__offers })
    const swaps = offers.flatMap((one, at) => { const was = offers.slice(0, at).findLast((each) => each.kind); return one.kind && was && was.kind !== one.kind && one.at - (offers[at - 1].kind ? one.at : offers[at - 1].at) < 600 ? [`${was.kind} → ${one.kind}`] : [] })
    check('6. while its blocks are carried, the offer on show is never swapped for another', offers.some((one) => one.kind) && swaps.length === 0, `${swaps.join(', ') || 'none'} of ${offers.map((one) => one.kind || '-').join(' ')}`)
    await reopened('move')
  }

  for (const part of ['turn-a', 'turn-b']) {
    if (!ONLY.includes(part)) continue
    const kinds = part === 'turn-a' ? ['line', 'heading', 'quote', 'callout'] : ['nested bullet', 'numbered item', 'task', 'toggle']
    // Notes on blocks, and notes tied to words, each once.
    const margins = () => h.evaluate((ED) => { let n = 0; const ids = new Set(); [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc.descendants((node) => { if (node.attrs?.margin) n++; for (const m of node.marks ?? []) if (m.type.name === 'marginNote') ids.add(m.attrs.id) }); return n + ids.size }, ED)
    /** Notes drawn beside the page that nobody can see: something cuts them off or lies over them (a callout did, 22 Dec). */
    const unseen = () => h.evaluate((ED) => [...[...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).querySelectorAll('.mf-margin-note')].filter((one) => {
      const r = one.getBoundingClientRect(), page = one.closest('.note-pane').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
      return r.width && y > page.top + 60 && y < page.bottom - 90 && !one.contains(document.elementFromPoint(x, y))
    }).map((one) => one.textContent.trim().slice(0, 30)), ED)
    /** Right-click on the words, “Turn into” › `into`. */
    const turn = async (spec, into) => {
      await rightClick(spec)
      await rowIn(MENU, 'Turn into').hover(); await h.locator(SUB).first().waitFor({ timeout: 2000 })
      // Every row it opened with stays on it until it is gone: turned, the line was no longer the block the menu was for, and
      // the menu shrank to four rows before it faded (22 Dec).
      await h.evaluate((MENU) => {
        const list = document.querySelector(MENU).querySelector('.tiptap-block-menu-list'), rows = () => list.querySelectorAll('[role^="menuitem"]').length
        window.menuKept = { was: rows(), least: rows() }
        new MutationObserver(() => list.isConnected && (window.menuKept.least = Math.min(window.menuKept.least, rows()))).observe(list, { childList: true, subtree: true })
      }, MENU)
      await rowIn(SUB, into).click({ timeout: 2000 }); await wait(250)
      const kept = await h.evaluate(() => window.menuKept)
      if (kept.least < kept.was) throw new Error(`the menu dropped from ${kept.was} rows to ${kept.least} as it closed`)
      await putAway()
    }
    for (const kind of kinds) {
      const { spec, back } = KINDS[kind]
      let targets = []
      try { await rightClick(spec); await rowIn(MENU, 'Turn into').hover(); await h.locator(SUB).first().waitFor({ timeout: 2000 }); targets = (await menuRows(SUB)).map((one) => one.name) } catch (error) { check(`4. ${kind}: its right-click has “Turn into” with a list`, false, error.message.split('\n')[0]) }
      await putAway()
      console.log('TURN', kind, JSON.stringify(targets))
      for (const into of targets) {
        const errorsAt = c.errors.length
        const before = await snap(), marked = await margins()
        const problems = []
        try {
          await turn(spec, into)
          const text = await h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc.textContent, ED)
          if (!text.includes(spec.words)) problems.push(`its words are gone after “${into}”`)
          if ((await margins()) !== marked) problems.push(`margin notes ${marked} → ${await margins()} after “${into}”`)
          const lost = await unseen()
          if (lost.length) problems.push(`kept but out of sight after “${into}”: ${lost.join(', ')}`)
          if (text.includes(spec.words) && back && into !== back) {
            // Turned back, its words and notes are all there; the shape may differ (a toggle turned into lines and
            // back holds its first line, the rest under it), and ⌘Z below must still bring back the note exactly.
            await turn(spec, back)
            const again = await h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc.textContent, ED)
            if (!again.includes(spec.words)) problems.push(`its words are gone turned back into “${back}”`)
            if ((await margins()) !== marked) problems.push(`margin notes ${marked} → ${await margins()} turned back into “${back}”`)
          }
        } catch (error) { problems.push(`could not do it: ${error.message.split('\n')[0]}`) }
        problems.push(...(await after(before, errorsAt)))
        if (problems.length) await shot(`turn-${kind}-${into}`.replace(/\W+/g, '-'))
        check(`4. ${kind} › “Turn into” › “${into}”${back && into !== back ? ` and back to “${back}”` : ''}: words and margin notes kept`, problems.length === 0, problems.join(' || '))
      }
    }
    await reopened(part)
  }

  if (ONLY.includes('more')) {
    // A version to look back at: the note closed and opened again, then changed, as a person comes back to it.
    await reopened('more, before the "…" walk')
    await nextLine(); await type('Came back to add this.'); await wait(1200)
    const MORE = '[data-open] [data-note-head] [aria-label="More"]'
    const OPEN = '[role="menu"][data-state="open"]'
    const openMore = async () => { await putAway(); await h.locator(MORE).last().click(); await h.locator(OPEN).first().waitFor({ timeout: 3000 }); await frame() }
    const lines = (q) => h.evaluate((q) => [...(q ? [...document.querySelectorAll(q)].at(-1)?.querySelectorAll('[data-menu-line]') ?? [] : [])].map((one) => ({ name: one.getAttribute('data-menu-line'), nest: one.getAttribute('aria-haspopup') === 'menu' })), q)
    const via = async (path) => {
      await openMore()
      for (const [i, name] of path.entries()) {
        const row = h.locator(`${OPEN} [data-menu-line="${name}"]`).last()
        if (i < path.length - 1) { await row.hover(); await wait(250); if (!(await h.locator(`${OPEN} [data-menu-line="${path[i + 1]}"]`).last().isVisible())) await row.click(); await wait(200) }
        // A choice already made (a radio row checked) changes nothing when chosen again, as on the Mac.
        else if (await row.evaluate((el) => el.getAttribute('role') === 'menuitemradio' && el.getAttribute('aria-checked') === 'true').catch(() => false)) return 'chosen'
        else { await watchSign(); await row.click({ timeout: 3000 }) }
      }
    }
    // Rows that take the note away, or reach outside the app; each has its own probe.
    const AWAY = /^(Move to the Bin|Move to a new book…|Move to book|Archive|Show in list|Open over the page|Open to the side|Open in a new tab|Quiet room|Open in a new window|Stick on the desktop|Read it to me|Make study cards from it|Move to Writing|Task|Question|Proofread|Share as picture…|Save as .*|Download|Copy title)$/
    const ASKS = { 'Give it a title': 'A title', 'Date it…': null, 'Move to…': null, 'Move to folder in Writing…': null, 'Add to a question as a clue…': null, 'Set a word aim': null }
    const doRow = async (path) => {
      const name = path.at(-1)
      const label = `5. "…" › ${path.map((one) => `“${one}”`).join(' › ')}`
      if (AWAY.test(name) || LEAVES.test(name) || (path[0] === 'Export' && !/^Copy/.test(name))) { console.log(`LEFT ${label}: takes the note away or leaves the app`); return }
      const errorsAt = c.errors.length
      const before = await snap()
      const problems = []
      try {
        if ((await via(path)) === 'chosen') { await putAway(); console.log(`NOTE  ${label}: already the choice`); return }
        const took = await signAfter(4000)
        if (took === null) problems.push('nothing showed in 4 s')
        else if (took > 300) problems.push(`no working sign within 300 ms: the first thing showed after ${took} ms`)
        await wait(300)
        if (ASKS[name]) { await type(ASKS[name]); await h.keyboard.press('Enter'); await wait(300) }
      } catch (error) { problems.push(`could not do it: ${error.message.split('\n')[0]}`) }
      // A look stays on as chosen (its own notice is its undo); a change to the words is taken back by ⌘Z.
      problems.push(...(await after(before, errorsAt, { keep: path[0] === 'Look' })))
      if (problems.length) await shot(`more-${name}`.replace(/\W+/g, '-'))
      check(`${label}: still runs, no error, the note kept`, problems.length === 0, problems.join(' || '))
    }
    await openMore()
    const top = await lines(OPEN)
    // The owner, 17 Dec: "One-row groups … and the Bin alone at the foot of every “⋯”" and ""Proofread" sits in both the
    // note's “⋯” and Writing tools": no group of one line, the Bin the last line of the last group in red, and Proofread
    // only inside “Writing tools”, never a line of the “…” itself.
    const shape = await h.evaluate((q) => {
      const menu = [...document.querySelectorAll(q)].at(-1)
      const rows = [...(menu?.querySelectorAll('[role^=menuitem]') ?? [])]
      const last = rows.at(-1)
      return {
        lone: [...(menu?.querySelectorAll('[data-menu-group]') ?? [])].filter((one) => one.querySelectorAll('[role^=menuitem]').length === 1).map((one) => one.dataset.menuGroup),
        last: last?.getAttribute('data-menu-line') ?? last?.textContent.trim() ?? '', inGroup: !!last?.closest('[data-menu-group]'), red: last?.getAttribute('data-variant') === 'destructive'
      }
    }, OPEN)
    check('5. the "…": no group of one line, the Bin the last line of the last group in red, Proofread only in “Writing tools”',
      !shape.lone.length && /to the Bin$/.test(shape.last) && shape.inGroup && shape.red && !top.some((one) => one.name === 'Proofread') && top.some((one) => one.name === 'Writing tools' && one.nest),
      JSON.stringify({ shape, top: top.map((one) => one.name) }))
    await putAway()
    console.log('MORE', JSON.stringify(top.map((one) => one.name)))
    for (const { name, nest } of top) {
      if (name === 'Version history') continue
      if (!nest) {
        await doRow([name])
        // A locked note takes no words, so it is unlocked from the same menu, or every line after it is tried on a note
        // nobody can write in (it was, and the last check blamed “Version history” for it).
        if (name === 'Lock this note') {
          await intoNote(); await type(' Typed while locked.'); await wait(300)
          const held = !(await snap()).includes('Typed while locked.')
          await putAway(); await via(['Unlock this note']); await wait(400)
          await intoNote(); await type(' Typed once unlocked.'); await wait(300)
          const takes = (await snap()).includes('Typed once unlocked.')
          check('5. "…" › “Lock this note”: locked it takes no words, unlocked from the same menu it does', held && takes, JSON.stringify({ held, takes }))
        }
        continue
      }
      let inner = []
      try { await openMore(); await h.locator(`${OPEN} [data-menu-line="${name}"]`).last().hover(); await wait(350); inner = (await lines(OPEN)).filter((one) => !one.nest).map((one) => one.name) } catch {}
      await putAway()
      for (const one of inner) await doRow([name, one])
    }
    // “Version history”: opened, the slider moved back, back to now, and the note still takes words (it stopped the window).
    {
      const errorsAt = c.errors.length
      const problems = []
      try {
        await via(['Version history']); await wait(600)
        const slider = h.locator('[role="slider"][aria-label="Version"]').first()
        if (await slider.isVisible().catch(() => false)) {
          await slider.focus(); await h.keyboard.press('ArrowLeft'); await wait(600)
          const said = await h.locator('[data-version-said]').first().innerText().catch(() => '')
          if (!/older version/i.test(said)) problems.push(`moved back, the slider says: “${said.slice(0, 60)}”`)
          // Its right end is the note as it reads now, its last words in it.
          await h.keyboard.press('End'); await wait(900)
          const now = await h.locator('[data-version-said]').first().innerText().catch(() => '')
          if (!/as it reads now/i.test(now)) problems.push(`at its right end the slider says: “${now.slice(0, 60)}”`)
          await h.getByRole('button', { name: 'Back to now' }).first().click(); await wait(600)
        } else {
          const notice = await h.locator('[data-toast]').first().innerText().catch(() => '')
          if (!/No earlier versions/.test(notice)) problems.push(`no slider and no word why (notice: “${notice.slice(0, 60)}”)`)
          else console.log('NOTE  Version history: no earlier version kept yet, said so')
        }
        await intoNote(); await type(' Typed after the versions.'); await wait(300)
        if (!(await snap()).includes('Typed after the versions.')) problems.push('words typed after going back to now did not show')
      } catch (error) { problems.push(`could not do it: ${error.message.split('\n')[0]}`) }
      const broke = await stopped()
      if (broke) problems.push(`the window stopped: ${broke}`)
      const errors = newErrors(errorsAt)
      if (errors.length) problems.push(`errors: ${errors.slice(0, 2).join(' / ').slice(0, 300)}`)
      if (problems.length) await shot('more-version-history')
      check('5. "…" › “Version history”: opened, slider moved back, back to now, the note still takes words, no window stopped', problems.length === 0, problems.join(' || '))
    }
    await reopened('more')
  }

  if (ONLY.includes('pictures')) {
    const pic = KINDS.picture.spec
    const cursorOver = async () => { const b = await find(pic); await h.mouse.move((b.left + b.right) / 2, (b.top + b.bottom) / 2, { steps: 2 }); await wait(150); return h.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); const rules = []; const walk = (list) => { for (const r of list) { if (r.cssRules) walk(r.cssRules); if (r.selectorText && r.style?.cursor) { try { if (el.matches(r.selectorText)) rules.push(`${r.selectorText.slice(0, 80)}{${r.style.cursor}}`) } catch {} } } }; for (const sheet of document.styleSheets) { try { walk(sheet.cssRules) } catch {} } return `${getComputedStyle(el).cursor} on ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} inline:${el.style.cursor} rules:${rules.join(' ; ')}` }, [(b.left + b.right) / 2, (b.top + b.bottom) / 2]) }
    const plain = await cursorOver()
    // Every row but the cut out, each taken back; the cut out last, kept, to look at the picture after it.
    await everyRow('picture', pic, KINDS.picture.title, { skip: /^Cut out the subject$/, step: '6.' })
    await useRow('picture', pic, 'Effects', { sub: 'Cut out the subject', slow: 20000, keep: true, step: '6.' })
    // Seconds on this Mac: a person looks at the picture once “Cutting out…” is gone. Pressed sooner, the menu was the old
    // picture's, and it closed as the cut-out took that picture's place (25 Dec).
    await until(() => h.evaluate(() => !document.querySelector('[data-picture-busy]')), 20000); await wait(300)
    const cut = await h.evaluate((ED) => { let on = null; [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc.descendants((node) => { if (node.type.name === 'image') on = !!node.attrs.cutoutOn }); return on }, ED)
    if (!cut) console.log('NOTE  the cut out did not come on (this Mac may not cut out); its picture is still checked as a picture')
    let title = null
    try { await rightClick(pic); await shot('cutout-rightclick'); title = (await menuTitle()).kind } catch (error) { title = `no menu: ${error.message.split('\n')[0]}` }
    await putAway()
    const cursor = await cursorOver()
    check('6. after “Cut out the subject”, the picture is still a picture: its right-click is the "Picture" menu, a hand cursor over it', title === 'Picture' && /pointer|grab|zoom-in/.test(cursor) && cursor !== 'text', JSON.stringify({ cutoutOn: cut, title, cursor, before: plain }))
    check('6. a picture shows a hand cursor over it before any effect', /pointer|grab|zoom-in/.test(plain), plain)
    await reopened('pictures')
  }
  // ---------- Breaking it (the owner, 17 Dec: "when i say break the system i mean break the system … break every single
  // slash commands, using them together, writing weird notes using the options in the ... menu all of it"; and what they
  // still hit: "the margin notes overlapping with content as soon as i create a column layout, or the app breaking as
  // soon as i try to see other page versions of, dragging to create columns being rejected"). Every step is checked the
  // one hard way (`broken`): the window runs, no page error, no menu left up, no words drawn on other words anywhere in
  // the note, no margin note on words, and ⌘Z puts the note back exactly as it was.
  //   break-slash-<host>  every "/" command the menu lists, run inside a fresh <host>: line, bullet, quote, callout,
  //                       toggle, column, cell (a table's). Commands that open a Mac file dialog or the microphone are
  //                       named in a LEFT line and not pressed.
  //   break-columns       every kind of block dragged to the right of a line, and to the left, to make columns; then
  //                       beside the line with a margin note; then into a row that already has two columns
  //   break-type          weird writing: a 3,000-letter word, six scripts and emoji, 30 Returns and back, a list
  //                       tabbed 12 deep and back, ⌫ at the start and Delete at the end of every kind, a selection
  //                       from the quote into the table deleted, ⌘A then "/", ⌘X ⌘V, ⌘Z and ⇧⌘Z hammered
  //   break-versions      the note changed across six visits, then every version in “Version history” stepped through
  const wordsOverWords = () => h.evaluate((ED) => {
    const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
    if (!ed) return ['no editor']
    const rects = []
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      // A formula's MathML copy is for screen readers: drawn nowhere (KaTeX clips it), so it is never words on words.
      if (!n.textContent.trim() || el.closest('.katex-mathml') || (() => { for (let e = el; e && e !== document.body; e = e.parentElement) { const st = getComputedStyle(e); if (st.clip === 'rect(0px, 0px, 0px, 0px)' || (st.overflow === 'hidden' && e.getBoundingClientRect().width <= 1)) return true } return false })() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      // Words cut off by a box that clips them (a link card's description held to two lines) are drawn nowhere past its
      // edge: each line is read within that box, as it shows (Git Deep Dive's cards, 18 Dec: a third line, hidden,
      // counted as standing on "www.youtube.com").
      let clip = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 }
      for (let e = el; e && e !== ed; e = e.parentElement) {
        if (getComputedStyle(e).overflow === 'visible') continue
        const b = e.getBoundingClientRect()
        clip = { left: Math.max(clip.left, b.left), top: Math.max(clip.top, b.top), right: Math.min(clip.right, b.right), bottom: Math.min(clip.bottom, b.bottom) }
      }
      // A formula's own marks (a dot over q, a power) are set on its letters on purpose: one formula is one thing.
      const formula = el.closest('.katex')
      const range = document.createRange(); range.selectNodeContents(n)
      for (const whole of range.getClientRects()) {
        const r = { left: Math.max(whole.left, clip.left), top: Math.max(whole.top, clip.top), right: Math.min(whole.right, clip.right), bottom: Math.min(whole.bottom, clip.bottom) }
        r.width = r.right - r.left; r.height = r.bottom - r.top
        if (r.width > 2 && r.height > 4) rects.push({ r, n, formula, words: n.textContent.trim().slice(0, 20) })
      }
    }
    const hits = []
    for (let i = 0; i < rects.length && hits.length < 4; i++) for (let j = i + 1; j < rects.length && hits.length < 4; j++) {
      const a = rects[i], b = rects[j]
      if (a.n === b.n || (a.formula && a.formula === b.formula)) continue
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), hh = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      if (w > 3 && hh > Math.min(a.r.height, b.r.height) * 0.45) hits.push(`“${a.words}” on “${b.words}”`)
    }
    return hits
  }, ED)
  /** Words running off the page sideways: the note's pane scrolls sideways or a line stands past the page's right edge. */
  const sideways = () => h.evaluate((ED) => {
    const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
    const pane = ed?.closest('[data-open]')
    return pane && pane.scrollWidth > pane.clientWidth + 2 ? `the note's pane scrolls sideways (${pane.scrollWidth} > ${pane.clientWidth})` : ''
  }, ED)
  const broken = async (before, errorsAt, { keep = false, undo = 16, label = '' } = {}) => {
    const problems = []
    const over = await wordsOverWords(); if (over.length) problems.push(`words over words: ${over.join('; ')}`)
    const notes = await marginOverWords(); if (notes.length) problems.push(`a margin note over words: ${notes.slice(0, 2).join('; ')}`)
    const side = await sideways(); if (side) problems.push(side)
    await putAway()
    const broke = await stopped()
    if (broke) problems.push(`the window stopped: ${broke}`)
    const errors = newErrors(errorsAt)
    if (errors.length) { problems.push(`errors: ${errors.slice(0, 2).join(' / ').slice(0, 300)}`); for (const one of errors) console.log('ERROR-FULL', one.slice(0, 6000)) }
    if (problems.length && label) await shot(`break-${label}`.replace(/\W+/g, '-').slice(0, 70))
    if (!keep && !broke) { const left = await undoBack(before, undo); if (left) problems.push(`⌘Z left the note changed: ${left}`) }
    return problems
  }
  /**
   * ⌘Z until the note is as it was, never past it: a ⌘Z that takes away blocks, leaving fewer than the note had before
   * the step, went past it, and is put back (⇧⌘Z) and said. A step of several changes (⌫ twice: a join, then a letter)
   * comes back one ⌘Z each, newest first, so fewer blocks than before after the first ⌘Z is not yet past it: that was
   * read as "no ⌘Z brings it back" for a code block joined up, which two ⌘Z put back (18 Dec).
   */
  const blocks = (json) => (json === 'NO EDITOR' ? -1 : (JSON.parse(json).content ?? []).length)
  const undoBack = async (before, times) => {
    if (!diff(before, await snap())) return null
    await intoNote()
    let was = await snap()
    const first = diff(before, was)
    for (let i = 0; i < times; i++) {
      await h.keyboard.press('Meta+z'); await wait(120)
      const now = await snap()
      if (!diff(before, now)) return null
      if (blocks(now) < blocks(before) && blocks(now) < blocks(was)) { await h.keyboard.press('Meta+Shift+z'); await wait(150); return `no ⌘Z brings it back: one more takes away what was there before (${diff(before, await snap())}); right after the step: ${first}` }
      was = now
    }
    return `${diff(before, await snap())}; right after the step: ${first}`
  }
  const step = async (label, run, opts = {}) => {
    const errorsAt = c.errors.length
    const before = await snap()
    let problems = []
    try { await run() } catch (error) { problems.push(`could not do it: ${error.message.split('\n')[0]}`) }
    problems = [...problems, ...(await broken(before, errorsAt, { ...opts, label }))]
    check(`9. ${label}`, problems.length === 0, problems.join(' || '))
    return problems.length === 0
  }

  const HOSTS = {
    line: async () => { await nextLine() },
    bullet: async () => { await nextLine(); await slash('Bulleted list'); await type('Host bullet'); await h.keyboard.press('Enter') },
    quote: async () => { await nextLine(); await slash('Quote'); await type('Host quote'); await h.keyboard.press('Shift+Enter') },
    callout: async () => { await nextLine(); await slash('Callout'); await type('Host callout'); await h.keyboard.press('Enter') },
    toggle: async () => { await nextLine(); await slash('Toggle'); await type('Host toggle'); await h.keyboard.press('Enter') },
    column: async () => { await nextLine(); await slash('Columns') },
    cell: async () => { await nextLine(); await slash('Table') },
  }
  // Pressed, these leave the app: a Mac file dialog on the person's screen, or the microphone.
  const SLASH_LEAVES = /^(Add a PDF|Attach a file|File|PDF|Image|From your iPhone…|Voice note|Call or lecture|Dictate)$/
  for (const [host, make] of Object.entries(HOSTS)) {
    if (!ONLY.includes(`break-slash-${host}`)) continue
    // Every command the "/" menu lists, read from the menu itself.
    await nextLine(); await type('/'); await wait(400)
    const all = await h.evaluate(() => [...document.querySelectorAll('.tiptap-slash-menu .tiptap-slash-menu-title')].map((one) => one.textContent.trim()))
    await h.keyboard.press('Escape'); await wait(150); await h.keyboard.press('Backspace')
    console.log('SLASH', all.length, JSON.stringify(all))
    check(`9. the "/" menu lists its commands (${host})`, all.length >= 30, JSON.stringify(all))
    for (const name of all) {
      if (SLASH_LEAVES.test(name)) { console.log(`LEFT  /${name} in a ${host}: leaves the app`); continue }
      await step(`"/${name}" inside a ${host}: nothing on other words, still runs, ⌘Z takes it all back`, async () => {
        await make()
        // The note's shape without its words: a command that leaves it the same made nothing.
        const shape = async () => (await snap()).replace(/"text":"(?:[^"\\]|\\.)*"/g, '"text":""')
        const plain = await shape()
        await type(`/${name}`); await wait(350)
        const item = h.locator('.tiptap-slash-menu button, .tiptap-slash-menu [role="option"]').filter({ has: h.locator('.tiptap-slash-menu-title', { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).first()
        if (await item.count()) await item.click(); else await h.keyboard.press('Enter')
        await wait(500)
        // Whatever it asked for (a link, a name, a sheet), a person types something and presses Return, as they would.
        // A command that asks first (a picker, a shelf, a field of its own) has the focus out of the note's words.
        const asked = await h.evaluate((ED) => { const a = document.activeElement; const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()); return !!a && a !== document.body && !(ed && a === ed) && !!(a.matches('input, textarea, [contenteditable="true"], [role="listbox"], [role="dialog"] *') || a.closest('[role="dialog"], [data-margin-note]')) }, ED)
        if (asked) {
          const field = await h.evaluate(() => !!document.activeElement?.closest('[data-margin-note]'))
          await type('Weird ask 1'); await wait(250)
          await h.keyboard.press(field ? 'Escape' : 'Enter'); await wait(400)
          if (!field && (await h.evaluate(() => !!document.querySelector('[role="dialog"]')))) { await h.keyboard.press('Escape'); await wait(300) }
        }
        await type('w'); await wait(250)
        if (name !== 'Text' && !asked && (await shape()) === plain) throw new Error(`"/${name}" made nothing and asked nothing: the note's blocks and marks are as they were`)
      })
    }
    await reopened(`break-slash-${host}`)
  }

  if (ONLY.includes('break-columns')) {
    // Margin notes on more lines first, as the owner's notes have them.
    for (const words of ['Heading words', 'Quote words', 'Bullet words', 'Plain words']) {
      const at = await find({ words })
      await h.mouse.click(at.x + 20, at.y); await frame()
      await h.keyboard.press('Meta+Alt+m'); await wait(400)
      if (!(await h.evaluate(() => !!document.activeElement?.closest('[data-margin-note]')))) { const f = h.locator(`${ED} [data-margin-note] .mf-margin-text`).last(); if (await f.count()) await f.click() }
      await type(`Note on ${words.split(' ')[0]}`); await h.keyboard.press('Escape'); await wait(250)
    }
    await putAway()
    // To the right of a block (its right quarter) or its left edge, level with its first line.
    const side = (spec, where) => async () => { const b = await find(spec); const y = (b.line ?? b).top + 10; return { x: where === 'right' ? b.right - 14 : b.left + 8, y } }
    const madeRow = (target) => async () => { const a = await find(target); return !!a && a.chain.includes('column') }
    const order = ['heading', 'line', 'bullet', 'numbered item', 'task', 'quote', 'callout', 'code', 'table', 'divider', 'toggle', 'picture']
    for (const kind of order) {
      for (const [where, target] of [['right', { words: 'Plain words' }], ['left', { words: 'Plain words' }], ['right', { words: 'Paragraph words' }]]) {
        if (kind === 'line' && target.words === 'Paragraph words') continue // the line itself
        await step(`${kind} dragged to the ${where} of “${target.words}” makes two columns, margin notes hidden in them, nothing on other words`, async () => {
          const sign = await carry(KINDS[kind].spec, side(target, where))
          const ok = await (madeRow(target))()
          if (!ok) throw new Error(`refused: no columns made (a drop sign showed: ${sign}; it stands in ${(await find(KINDS[kind].spec))?.chain.join(' › ')})`)
          await h.mouse.move(5, 5); await wait(500)
          const drawn = await h.evaluate((ED) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()); return [...ed.querySelectorAll('.mf-column .mf-margin-note')].filter((one) => one.checkVisibility()).length }, ED)
          if (drawn) throw new Error(`${drawn} margin note(s) drawn inside the columns`)
        })
      }
    }
    // Into a row that already has two columns: a third.
    await step('a line dragged to the right of a column in the note’s row makes a third column', async () => {
      await carry({ words: 'Plain words' }, side({ words: 'Right column words' }, 'right'))
      const n = await h.evaluate((ED) => { let most = 0; [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc.descendants((node) => { if (node.type.name === 'columns') most = Math.max(most, node.childCount) }); return most }, ED)
      if (n < 3) throw new Error(`refused: the row still has ${n} columns`)
    })
    await reopened('break-columns')
  }

  if (ONLY.includes('break-type')) {
    await step('a 3,000-letter word on its own line stays on the page, wrapped', async () => { await nextLine(); await h.keyboard.insertText('x'.repeat(3000)); await wait(400) })
    await step('six scripts and emoji in one line', async () => { await nextLine(); await type('Ελληνικά עברית العربية 日本語 한국어 हिन्दी 😀👍🏽👨‍👩‍👧 é ﷽'); await wait(300) })
    await step('30 Returns then 30 ⌫ leaves the note as it was', async () => { await nextLine(); for (let i = 0; i < 30; i++) await h.keyboard.press('Enter'); for (let i = 0; i < 30; i++) await h.keyboard.press('Backspace'); await wait(300) })
    await step('a bullet tabbed 12 deep, then ⇧Tab 12 times', async () => {
      const at = await find({ words: 'Nested words' }); await h.mouse.click(at.x + 20, at.y); await h.keyboard.press('Meta+ArrowRight')
      for (let i = 0; i < 12; i++) { await h.keyboard.press('Enter'); await type(`d${i}`); await h.keyboard.press('Tab') }
      for (let i = 0; i < 12; i++) await h.keyboard.press('Shift+Tab')
      await wait(300)
    // Each line and each Tab is a step of its own for ⌘Z, as in any editor: 36 here and the ⇧Tabs. At 16 ⌘Z the walk
    // stopped with d0 to d4 still in the list and called the list split (18 Dec frames).
    }, { undo: 60 })
    for (const words of ['Heading words', 'Bullet words', 'Numbered words', 'Second numbered', 'Task words', 'Quote words', 'Callout words', 'code_words', 'Toggle words', 'Inside toggle words', 'Left column words', 'Right column words', 'Plain words', 'Paragraph words']) {
      await step(`⌫ twice at the start of “${words}”`, async () => { const at = await find({ words }); await h.mouse.click(at.x + 10, at.y); await h.keyboard.press('Meta+ArrowLeft'); await h.keyboard.press('Backspace'); await h.keyboard.press('Backspace'); await wait(300) })
      await step(`Delete twice at the end of “${words}”`, async () => { const at = await find({ words }); await h.mouse.click(at.x + 10, at.y); await h.keyboard.press('Meta+ArrowRight'); await h.keyboard.press('Delete'); await h.keyboard.press('Delete'); await wait(300) })
    }
    await step('a selection from the quote into the table, deleted', async () => {
      const q = await find({ words: 'Quote words' }); await h.mouse.click(q.x + 30, q.y)
      const t = await find({ words: 'Table words' }); await h.keyboard.down('Shift'); await h.mouse.click(t.x + 20, t.y); await h.keyboard.up('Shift')
      await h.keyboard.press('Backspace'); await wait(400)
    })
    await step('⌘A then "/" and a quote', async () => { await intoNote(); await h.keyboard.press('Meta+a'); await type('/Quote'); await wait(300); await h.keyboard.press('Enter'); await wait(400) })
    await step('⌘A ⌘X then ⌘V puts every block back', async () => {
      const had = await holdings()
      await intoNote(); await h.keyboard.press('Meta+a'); await h.keyboard.press('Meta+x'); await wait(400); await pasteCopied(electron, h); await wait(800)
      const has = await holdings()
      if (has !== had) throw new Error(`holdings changed: ${had.length} → ${has.length}`)
    }, { keep: true })
    await step('⌘Z and ⇧⌘Z hammered 20 times while typing', async () => { await nextLine(); for (let i = 0; i < 20; i++) { await type(`h${i} `); await h.keyboard.press('Meta+z'); await h.keyboard.press('Meta+Shift+z') } await wait(300) }, { undo: 60 })
    await reopened('break-type')
  }

  if (ONLY.includes('break-versions')) {
    // Six visits, each changing the note, as a person comes back to a note over a week.
    for (let i = 1; i <= 6; i++) { await reopened(`break-versions, visit ${i}`); await nextLine(); await type(`Visit ${i} words.`); await wait(1500) }
    const MORE = '[data-open] [data-note-head] [aria-label="More"]'
    await step('every version in “Version history” stepped through, back to now, then typed in', async () => {
      await putAway(); await h.locator(MORE).last().click(); await wait(300)
      await h.locator('[role="menu"][data-state="open"] [data-menu-line="Version history"]').last().click(); await wait(700)
      const slider = h.locator('[role="slider"][aria-label="Version"]').first()
      if (!(await slider.isVisible().catch(() => false))) throw new Error('no slider after six visits')
      await slider.focus()
      const seen = new Set()
      for (let i = 0; i < 40; i++) {
        await h.keyboard.press('ArrowLeft'); await wait(450)
        const broke = await stopped(); if (broke) throw new Error(`stopped at version step ${i + 1}: ${broke}`)
        const said = await h.locator('[data-version-said]').first().innerText().catch(() => '')
        const over = await wordsOverWords(); if (over.length && over[0] !== 'no editor') throw new Error(`step ${i + 1} (${said.slice(0, 40)}): words over words: ${over.join('; ')}`)
        if (seen.has(said)) break
        seen.add(said)
      }
      for (let i = 0; i < 40; i++) { await h.keyboard.press('ArrowRight'); await wait(150) }
      await h.getByRole('button', { name: 'Back to now' }).first().click(); await wait(600)
      await intoNote(); await type(' Typed after every version.'); await wait(300)
      if (!(await snap()).includes('Typed after every version.')) throw new Error('words typed after the versions did not show')
      console.log(`NOTE  versions stepped: ${seen.size}`)
    }, { keep: true })
  }

  //   break-marks-<host>  what a writer types at a line's start, inside each host: "# ", "## ", "> ", "- ", "* ", "1. ",
  //                       "[] ", "```", "---", "$$", and "**bold**", "_slant_", "`code`", "==mark==" mid-line
  //   break-keys          the formatting and moving keys on every kind: ⌘B ⌘I ⌘U ⌘E ⇧⌘X ⌘K, ⌥⇧↑ and ⌥⇧↓ to move the
  //                       line, ⇧⌘7 ⇧⌘8 ⇧⌘9 lists, Tab and ⇧Tab, ⌘D, and the same in a table cell
  //   break-paste         a web page's lists and a table, 200 lines of words, a link pasted over words, markdown text,
  //                       and each of those into code, a table cell, a quote and a column
  //   break-margin        a margin note on every kind, then each kind turned with "/" commands, joined with ⌫, split with
  //                       Return, the window made narrow and wide, the Margin look on and off
  //   break-nested        every right-click row on a line inside a column, a toggle, a callout and a quote
  //   break-sweep         every page of the book opened in turn (with +owner: the owner's own ~1,000 notes): no words
  //                       on words, no margin note on words, no error, the window running
  for (const [host, make] of Object.entries(HOSTS)) {
    if (!ONLY.includes(`break-marks-${host}`)) continue
    // What each one must make, read from the note at the caret: not only "nothing broke" but "it did what it says".
    const MAKES = { '# Mark heading': 'heading', '## Mark heading': 'heading', '> Mark quote': 'blockquote', '- Mark dash': 'bulletList', '* Mark star': 'bulletList', '1. Mark one': 'orderedList', '[] Mark task': 'taskList', '[ ] Mark box': 'taskList', '``` Mark code': 'codeBlock', '---': 'horizontalRule', '*** ': 'horizontalRule', '$$x^2$$': /math/i }
    const made = () => h.evaluate((ED) => {
      const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor
      const { $from } = ed.state.selection
      const kinds = []; for (let d = $from.depth; d > 0; d--) kinds.push($from.node(d).type.name)
      const near = []; const from = Math.max(0, $from.pos - 40); ed.state.doc.nodesBetween(from, Math.min(ed.state.doc.content.size, $from.pos + 2), (n) => { near.push(n.type.name); for (const m of n.marks ?? []) near.push(`mark:${m.type.name}`) })
      return { kinds, near, text: $from.parent.textContent.slice(0, 60) }
    }, ED)
    for (const typed of ['# Mark heading', '## Mark heading', '> Mark quote', '- Mark dash', '* Mark star', '1. Mark one', '[] Mark task', '[ ] Mark box', '``` Mark code', '---', '*** ', '$$x^2$$', 'Mid **bold** and _slant_ and `code` and ==mark== and ~~gone~~ words'])
      await step(`typed "${typed}" at a line's start inside a ${host}`, async () => {
        await make(); await type(typed); await wait(250)
        const got = await made()
        const want = MAKES[typed]
        const ok = !want ? ['mark:bold', 'mark:italic', 'mark:code', 'mark:highlight', 'mark:strike'].every((m) => got.near.includes(m)) || (await h.evaluate((ED) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor; const seen = new Set(); ed.state.doc.descendants((n) => { if (n.textContent?.includes('Mid')) n.descendants((k) => { for (const m of k.marks ?? []) seen.add(m.type.name) }) }); return ['bold', 'italic', 'code', 'highlight', 'strike'].filter((m) => !seen.has(m)) }, ED)).length === 0
          : [...got.kinds, ...got.near].some((k) => (want instanceof RegExp ? want.test(k) : k === want))
        if (!ok) throw new Error(`it did not make ${want ?? 'bold, slant, code, mark and struck words'}: at the caret ${JSON.stringify(got)}`)
        await type(' more'); await wait(200)
      })
    await reopened(`break-marks-${host}`)
  }

  if (ONLY.includes('break-keys')) {
    // The app's own keys (extensions/obsidian-shortcuts.ts): strike is ⇧⌘S, code ⌥⌘8, ⌘E shows the source. No key moves a line.
    const keys = ['Meta+b', 'Meta+i', 'Meta+u', 'Meta+Shift+s', 'Meta+Alt+8', 'Meta+Alt+9', 'Meta+Alt+4', 'Meta+Alt+5', 'Meta+Alt+6', 'Meta+Alt+7', 'Meta+Shift+7', 'Meta+Shift+8', 'Meta+Shift+9', 'Tab', 'Shift+Tab', 'Meta+d', 'Meta+Alt+1', 'Meta+Alt+2', 'Meta+Alt+0', 'Meta+e', 'Meta+a']
    for (const words of ['Heading words', 'Paragraph words', 'Bullet words', 'Nested words', 'Numbered words', 'Task words', 'Quote words', 'Callout words', 'code_words', 'Table words', 'Toggle words', 'Left column words', 'Plain words'])
      for (const key of keys)
        await step(`${key} on “${words}”, a word picked`, async () => {
          // Clicks far enough apart that the Mac counts a new double click, not a third and fourth click.
          await wait(650)
          const at = await find({ words }); await h.mouse.dblclick(at.x + 10, at.y); await wait(120)
          const picked = await h.evaluate((ED) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor; const { from, to } = ed.state.selection; return { from, to } }, ED)
          await h.keyboard.press(key); await wait(250)
          // A key that marks words must mark the word it was pressed on, not only leave the page whole.
          const MARK = { 'Meta+b': 'bold', 'Meta+i': 'italic', 'Meta+u': 'underline', 'Meta+Shift+s': 'strike', 'Meta+Alt+8': 'code' }[key]
          if (MARK && words !== 'code_words' && picked.to > picked.from) {
            const on = await h.evaluate(([ED, mark, { from, to }]) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor; let hit = false; ed.state.doc.nodesBetween(from, to, (n) => { if (n.isText && n.marks?.some((m) => m.type.name === mark)) hit = true }); return hit }, [ED, MARK, picked])
            if (!on) throw new Error(`${key} did not make the picked word ${MARK}`)
          }
          await putAway()
        })
    await reopened('break-keys')
  }

  if (ONLY.includes('break-paste')) {
    const page = { 'text/html': '<h2>From the web</h2><p>A <b>bold</b> line with <a href="https://example.org">a link</a>.</p><ul><li>One<ul><li>Inner</li></ul></li><li>Two</li></ul><table><tr><th>Name</th><th>Year</th></tr><tr><td>Ada</td><td>1843</td></tr></table><blockquote>Quoted from the web.</blockquote><pre><code>let x = 1</code></pre>', 'text/plain': 'From the web' }
    const long = Array.from({ length: 200 }, (_, i) => `Line ${i + 1} of a long paste, with enough words to wrap across the page once at least.`).join('\n')
    const md = '# Pasted heading\n\n- a\n  - b\n1. c\n\n> d\n\n```\ncode\n```\n\n| x | y |\n|---|---|\n| 1 | 2 |'
    const into = { line: async () => nextLine(), code: async () => { const at = await find({ words: 'code_words' }); await h.mouse.click(at.x + 10, at.y); await h.keyboard.press('Meta+ArrowRight') }, cell: async () => { const at = await find({ words: 'Table words' }); await h.mouse.click(at.x + 10, at.y); await h.keyboard.press('Meta+ArrowRight') }, quote: async () => { const at = await find({ words: 'Quote words' }); await h.mouse.click(at.x + 10, at.y); await h.keyboard.press('Meta+ArrowRight') }, column: async () => { const at = await find({ words: 'Left column words' }); await h.mouse.click(at.x + 10, at.y); await h.keyboard.press('Meta+ArrowRight') } }
    for (const [where, go] of Object.entries(into)) {
      await step(`a web page's heading, lists, table, quote and code pasted into ${where}`, async () => { await go(); await paste(h, page); await wait(700) })
      await step(`200 lines pasted into ${where}`, async () => { await go(); await paste(h, long); await wait(900) }, { undo: 4 })
      await step(`markdown text pasted into ${where}`, async () => { await go(); await paste(h, md); await wait(700) })
    }
    await step('a link pasted over picked words makes them a link', async () => { const at = await find({ words: 'Plain words' }); await h.mouse.dblclick(at.x + 10, at.y); await paste(h, 'https://example.org/over'); await wait(400) })
    await reopened('break-paste')
  }

  if (ONLY.includes('break-margin')) {
    const kinds = ['Heading words', 'Bullet words', 'Nested words', 'Numbered words', 'Task words', 'Quote words', 'Callout words', 'Toggle words', 'Plain words', 'Link words']
    for (const words of kinds) {
      const at = await find({ words }); await h.mouse.click(at.x + 20, at.y); await frame()
      await h.keyboard.press('Meta+Alt+m'); await wait(400)
      if (!(await h.evaluate(() => !!document.activeElement?.closest('[data-margin-note]')))) { const f = h.locator(`${ED} [data-margin-note] .mf-margin-text`).last(); if (await f.count()) await f.click() }
      await type(`Note by ${words.split(' ')[0]}, long enough to wrap in the margin twice over`); await h.keyboard.press('Escape'); await wait(250)
    }
    await putAway()
    check('9. margin notes on every kind, none on words', !(await marginOverWords()).length && !(await wordsOverWords()).length, JSON.stringify([await marginOverWords(), await wordsOverWords()]))
    for (const words of kinds) {
      for (const to of ['Text', 'Heading 1', 'Quote', 'Callout', 'Bulleted list', 'Checklist', 'Toggle', 'Code'])
        await step(`“${words}” with its margin note turned into ${to} by "/"`, async () => { const at = await find({ words }); await h.mouse.click(at.x + 10, at.y); await h.keyboard.press('Meta+ArrowLeft'); await type(`/${to}`); await wait(300); await h.keyboard.press('Enter'); await wait(400) })
      await step(`⌫ at the start of “${words}” joins it to the line above, both notes kept`, async () => { const at = await find({ words }); await h.mouse.click(at.x + 10, at.y); await h.keyboard.press('Meta+ArrowLeft'); await h.keyboard.press('Backspace'); await wait(400) })
      await step(`Return in the middle of “${words}” splits it, its note with its first half`, async () => { const at = await find({ words }); await h.mouse.click(at.x + 30, at.y); await h.keyboard.press('Enter'); await wait(400) })
    }
    for (const [w, hh] of [[760, 820], [1000, 800], [2200, 1000], [1440, 900]]) {
      await step(`the window ${w}×${hh} with every margin note`, async () => { await c.size(w, hh); await wait(900) }, { keep: true })
    }
    await reopened('break-margin')
  }

  if (ONLY.includes('break-nested')) {
    await everyRow('a line in a column', { words: 'Left column words' }, /.*/, { step: '9.' })
    await everyRow('a line in a toggle', { words: 'Inside toggle words' }, /.*/, { step: '9.' })
    await everyRow('the callout\'s words', { words: 'Callout words' }, /.*/, { step: '9.' })
    await reopened('break-nested')
  }

  if (ONLY.includes('break-sweep')) {
    const pages = (await c.writing()) ?? []
    const until = Date.now() + 230_000
    let opened = 0
    const bad = []
    for (const one of pages) {
      if (Date.now() > until) break
      const errorsAt = c.errors.length
      try {
        await c.send('capture', one.id)
        await h.waitForFunction((ED) => [...document.querySelectorAll(ED)].some((e) => e.editor && e.checkVisibility()), ED, { timeout: 5000 })
        await wait(350)
      } catch { bad.push(`${one.title ?? one.id}: did not open`); continue }
      opened++
      // A note shown as a board ("Reading this winter") has no page of words to read: its cards are another walk's.
      const strip = (list) => list.filter((one) => one !== 'no editor')
      const over = strip(await wordsOverWords()), notes = strip(await marginOverWords()), side = await sideways(), broke = await stopped(), errors = newErrors(errorsAt)
      const what = [over.length && `words on words ${over.slice(0, 2).join('; ')}`, notes.length && `note on words ${notes[0]}`, side, broke && `stopped ${broke}`, errors.length && `error ${errors[0].slice(0, 160)}`].filter(Boolean)
      if (what.length) { bad.push(`${String(one.title ?? one.id).slice(0, 50)}: ${what.join(' | ')}`); await shot(`sweep-${String(one.title ?? one.id).slice(0, 40)}`.replace(/\W+/g, '-')) }
    }
    console.log(`NOTE  sweep: ${opened} of ${pages.length} pages opened`)
    for (const one of bad) console.log('SWEEP', one)
    check(`9. every page opened in turn (${opened} of ${pages.length}): no words on words, no note on words, no error`, bad.length === 0, bad.slice(0, 6).join(' || '))
  }

  // ---------- crowd: breaking it by crowding it (the owner, 18 Dec, angry: "i asked your to try to break the system but im
  // still finding such silly bugs just by draggin and dropping a line or 2 and then clicking on the margin"). In "What a
  // commonplace book is" two quote credits in the margin were printed on each other, jumped on hover, vanished during a
  // block drag and landed beside the wrong quote after a drop. The walks above had one margin note, alone, so two never
  // met (Mistakes Not to Repeat, "Breaking it means crowding it"). This part opens the sandbox's richest real notes, where
  // side things crowd, and does the dumb things a person does without thinking, checking after every step:
  //   (a) no two side things overlap (margin notes, quote credits, footnote marks, citations, stickers, pictures, the
  //       block grip, the margin's "write a note" cue), none that did not already overlap as the note opened; no margin
  //       note on words; no words on words
  //   (b) every margin note is drawn, level with the top of its own line (the line whose block holds it in the note),
  //       within -6 to +14 px; every sticker keeps its place against its own line within 4 px
  //   (c) nothing moves more than 2 px, at any frame, while a line is hovered, and nothing moves once a click in the
  //       margin is put away with Esc; nothing drawn in the margin vanishes while a block is carried
  //   (d) no page error and no "This window stopped"
  //   (e) the note holds every margin note, sticker, footnote mark, footnote and citation it held, each on the same line;
  //       the saved copy (read back from the book) catches up with what is on screen
  // and for each drag: it lifted, a drop place showed, it landed where it was dropped; ⌘Z puts the lines back, ⇧⌘Z
  // puts the drop back. A FAIL names the note, the step and the numbers; the walk keeps going after one.
  // The notes are opened by ⌘K as a person opens them; nothing is written behind the app's back. The book is read (the
  // list of pages, to know a page's id for ⌘K's row; the saved copy, for (e)), never written. One seam: before ⌘Z the
  // keys are given back to the note (view.focus) when a drop left them elsewhere, where a person would click in it.
  //   qa/run-one.sh out-x editor-stress QA_ONLY=crowd        QA_BUDGET=<s> (400): steps past it are LEFT and one FAIL
  if (ONLY.includes('crowd')) {
    const END = started + Number(process.env.QA_BUDGET ?? 400) * 1000
    const FRAMES = process.env.QA_FRAMES && process.env.QA_FRAMES !== 'none' ? process.env.QA_FRAMES : null
    const r0 = (n) => Math.round(n)
    const skipped = []
    let deadline = END
    const room = (label) => { if (Date.now() < deadline) return true; skipped.push(label); console.log(`LEFT  crowd: ${label}: no time left in this run`); return false }
    /** A picture of the page after a drag, among the run's frames (named after the newest frame, so it sorts beside it) and in QA_SHOTS. */
    const dragShot = async (label) => {
      const name = `crowd-${label}`.replace(/\W+/g, '-').slice(0, 70)
      await shot(name)
      if (!FRAMES) return
      let newest = '0000'
      try { newest = readdirSync(FRAMES).filter((one) => /^\d{4}\.jpg$/.test(one)).sort().at(-1)?.slice(0, 4) ?? '0000' } catch {}
      await h.screenshot({ path: `${FRAMES}/${newest}-${name}.jpg`, type: 'jpeg', quality: 70, scale: 'css', timeout: 3000 }).catch(() => {})
    }

    /** The side things of a note held in its document, each with its line: "margin “…” @ listItem “…”". Order-free. */
    const holdOf = (json) => {
      const out = []
      const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
      const textOf = (node) => (node.text ?? '') + (node.content ?? []).map(textOf).join('')
      const walk = (node, line) => {
        if (!node || typeof node !== 'object') return
        const own = `${node.type} “${norm(textOf(node)).slice(0, 24)}”`
        const here = ['paragraph', 'heading', 'listItem', 'taskItem'].includes(node.type) ? own : line
        if (node.attrs?.margin) out.push(`margin “${norm(node.attrs.margin).slice(0, 40)}” @ ${own}`)
        // A note tied to words, once however many pieces its words are in, on the line holding them.
        for (const m of node.marks ?? []) if (m.type === 'marginNote' && !tiedSeen.has(m.attrs?.id)) (tiedSeen.add(m.attrs?.id), out.push(`margin “${norm(m.attrs?.margin).slice(0, 40)}” @ ${line}`))
        for (const s of node.attrs?.stickers ?? []) out.push(`sticker ${s.id} @ ${own}`)
        if (node.type === 'footnoteReference') out.push(`footnote mark ${node.attrs?.id} @ ${here}`)
        if (node.type === 'footnote') out.push(`footnote ${node.attrs?.id} “${norm(textOf(node)).slice(0, 30)}”`)
        if (node.type === 'citation') out.push(`citation ${node.attrs?.work || node.attrs?.pending || '?'} @ ${here}`)
        for (const one of node.content ?? []) walk(one, here)
      }
      const tiedSeen = new Set()
      walk(typeof json === 'string' ? JSON.parse(json) : json, 'the note')
      return out.sort()
    }
    /** What `now` lost and gained against `was`; with `lines` false, which line holds each is not compared. */
    const holdDiff = (was, now, lines = true) => {
      const cut = (list) => (lines ? list : list.map((one) => one.split(' @ ')[0]))
      const a = cut(was), b = cut(now)
      const left = [...b]
      const lost = a.filter((one) => { const i = left.indexOf(one); if (i < 0) return true; left.splice(i, 1); return false })
      if (!lost.length && !left.length) return null
      return `the note lost ${lost.length ? lost.slice(0, 3).join('; ') : 'nothing'} and gained ${left.length ? left.slice(0, 3).join('; ') : 'nothing'}`
    }

    /** Everything drawn beside the words, the margin notes against their own lines, the stickers against theirs, and the note itself. */
    const survey = () => h.evaluate((ED) => {
      const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
      if (!ed) return null
      const view = ed.editor.view, doc = view.state.doc
      const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
      const box = (el) => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom } }
      const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) }
      const things = []
      const seen = new Map()
      const add = (kind, key, el, rectEl = el) => {
        if (!rectEl || !shown(rectEl)) return
        const n = (seen.get(key) ?? 0) + 1; seen.set(key, n)
        // A sticker's scroll glide, read apart from its place (the sticker check below says why).
        things.push({ kind, key: n > 1 ? `${key} (${n})` : key, el, ...box(rectEl), slip: kind === 'sticker' ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m42 : 0 })
      }
      for (const note of ed.querySelectorAll('[data-margin-note]')) {
        const text = note.querySelector('.mf-margin-text'), mark = note.querySelector('.mf-margin-mark')
        // Its words as read: a note being written holds them as lines of a small editor, whose text runs them together.
        add('margin', `margin “${norm(text?.innerText).slice(0, 28)}”`, note, text && shown(text) ? text : mark)
      }
      ed.querySelectorAll('.mf-quote-credit').forEach((el) => add('credit', `credit “${norm(el.textContent).slice(0, 24)}”`, el))
      ed.querySelectorAll('sup.mf-footnote-ref').forEach((el) => add('footnote', `footnote mark ${el.getAttribute('data-footnote-ref')}`, el))
      ed.querySelectorAll('.mf-citation').forEach((el) => add('citation', `citation ${el.getAttribute('data-citation') ?? ''}`, el))
      ed.querySelectorAll('.hg-sticker[data-sticker], img[data-sticker]').forEach((el) => add('sticker', `sticker ${el.getAttribute('data-sticker') || norm(el.getAttribute('alt')).slice(0, 20)}`, el))
      ed.querySelectorAll('img').forEach((el) => {
        if (el.closest('[data-sticker], .ProseMirror-widget, [data-type="emoji"]') || el.getBoundingClientRect().width < 40) return
        add('picture', `picture “${norm(el.getAttribute('alt')).slice(0, 24)}”`, el)
      })
      const pane = ed.closest('[data-open]') ?? document
      pane.querySelectorAll('.tiptap-drag-handle').forEach((el) => { const st = getComputedStyle(el); if (st.visibility !== 'hidden' && Number(st.opacity) > 0.05) add('grip', 'the block grip', el, el.querySelector('.tiptap-drag-handle-grip') ?? el) })
      ed.querySelectorAll('.mf-margin-cue').forEach((el) => add('cue', 'the margin cue', el))
      const overlaps = []
      for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) {
        const a = things[i], b = things[j]
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue
        const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t)
        // The grip shown over a sticker in the margin stands on top of it, the press there the grip's: a fault only if
        // the sticker covers it (or hides it, the line then not to be carried).
        if (w > 2 && hh > 2 && [a.kind, b.kind].includes('grip') && [a.kind, b.kind].includes('sticker')) {
          const g = a.kind === 'grip' ? a : b
          if (document.elementFromPoint(Math.max(a.l, b.l) + w / 2, Math.max(a.t, b.t) + hh / 2)?.closest('.tiptap-drag-handle') === g.el) continue
        }
        if (w > 2 && hh > 2) overlaps.push({ pair: [a.key, b.key].sort().join(' and '), kinds: [a.kind, b.kind], w: Math.round(w), h: Math.round(hh), at: `${Math.round(Math.max(a.l, b.l))},${Math.round(Math.max(a.t, b.t))}` })
      }
      const margins = [], stickers = []
      doc.descendants((node, pos) => {
        if (!node.attrs?.margin && !node.attrs?.stickers?.length) return true
        const $p = doc.resolve(pos)
        let inColumn = false
        for (let d = $p.depth; d > 0; d--) if ($p.node(d).type.name === 'column') inColumn = true
        const dom = view.nodeDOM(pos)
        const own = dom?.nodeType === 1 ? box(dom) : null
        const line = `${node.type.name} “${norm(node.textContent).slice(0, 24)}”`
        if (node.attrs.margin) {
          const key = `margin “${norm(node.attrs.margin).slice(0, 28)}”`
          const drawn = things.find((one) => one.key === key)
          margins.push({ key, line, inColumn, lineTop: own?.t ?? null, top: drawn ? drawn.t : null })
        }
        for (const s of node.attrs.stickers ?? []) {
          const el = ed.querySelector(`.hg-sticker[data-sticker="${CSS.escape(String(s.id))}"]`)
          const r = el && shown(el) ? el.getBoundingClientRect() : null
          // Its place on its line, its scroll glide left out: a sticker trails the words by up to a quarter of a scroll
          // and eases back (extensions/stickers.tsx glide, the owner's ask, 16 Dec), so read just after the walk's own
          // scroll it was still on its way, and that read as the hover or the click moving it.
          const slip = el ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m42 : 0
          stickers.push({ key: `sticker ${s.id}`, line, dx: r && own ? r.left - own.l : null, dy: r && own ? r.top - slip - own.t : null })
        }
        return true
      })
      // Notes tied to words: each against the row its first word is on, not its block (the owner, 18 Dec: "tie margin
      // notes to words").
      const tiedSeen = new Set()
      doc.descendants((node, pos) => {
        if (!node.isText) return true
        for (const m of node.marks) {
          if (m.type.name !== 'marginNote' || tiedSeen.has(m.attrs.id)) continue
          tiedSeen.add(m.attrs.id)
          const $p = doc.resolve(pos)
          let inColumn = false
          for (let d = $p.depth; d > 0; d--) if ($p.node(d).type.name === 'column') inColumn = true
          const key = `margin “${norm(m.attrs.margin).slice(0, 28)}”`
          const drawn = things.find((one) => one.key === key)
          const lineEl = view.nodeDOM($p.before())
          const looks = lineEl?.nodeType === 1 ? getComputedStyle(lineEl) : null
          const spare = looks ? Math.max(0, (parseFloat(looks.lineHeight) - parseFloat(looks.fontSize)) / 2) || 0 : 0
          let rowTop = null
          try { rowTop = view.coordsAtPos(pos, 1).top - spare } catch {}
          margins.push({ key, line: `${$p.parent.type.name} “${norm($p.parent.textContent).slice(0, 24)}” at “${norm(node.text).slice(0, 12)}”`, inColumn, lineTop: rowTop, top: drawn ? drawn.t : null })
        }
        return false
      })
      const blocks = [...ed.children].filter((el) => !el.classList.contains('ProseMirror-widget')).map((el, i) => ({ key: `block ${i + 1} “${norm(el.textContent).slice(0, 20)}”`, l: el.getBoundingClientRect().left, t: el.getBoundingClientRect().top }))
      return {
        things: things.map(({ el, ...rest }) => rest), overlaps, margins, stickers, blocks,
        // The ids the app gives its blocks for itself are left out: they are set as a note is read, outside ⌘Z.
        json: JSON.stringify(doc.toJSON(), (key, value) => (key === 'blockId' || key === 'cutout' ? undefined : value)),
      }
    }, ED)

    /** How the page is laid out: its scroll, each block's top and height that changed size, the caret, who has the keys. */
    const laidOut = () => h.evaluate((ED) => {
      const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
      if (!ed) return null
      let box = ed.parentElement
      while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
      const { from, to } = ed.editor.state.selection
      const at = document.activeElement
      return {
        scroll: box ? Math.round(box.scrollTop) : null, height: box ? box.scrollHeight : null, sel: `${from}-${to}`,
        keys: at === document.body ? 'body' : `${at?.tagName.toLowerCase()}${at?.className && typeof at.className === 'string' ? '.' + at.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`,
        blocks: [...ed.children].map((el, i) => { const r = el.getBoundingClientRect(); return `${i}:${el.tagName.toLowerCase()}${el.classList.contains('ProseMirror-widget') ? '(w)' : ''} ${Math.round(r.top)}+${Math.round(r.height)}` }).join(' '),
      }
    }, ED)
    /** The pointer put out of the way, right of the words, low on the page, as a hand rests off what it reads. */
    const park = async () => {
      const at = await h.evaluate((ED) => {
        const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
        const r = ed?.getBoundingClientRect()
        return { x: Math.min(innerWidth - 220, (r?.right ?? innerWidth - 300) + 30), y: innerHeight - 14 }
      }, ED)
      await h.mouse.move(at.x, at.y, { steps: 2 }); await wait(220)
    }
    const dropSign = () => h.evaluate(() => [...document.querySelectorAll('.prosemirror-dropcursor-block, .prosemirror-dropcursor-inline, [data-drop-line], [data-drop-room], .mf-column-drop, .mf-drop-beside')].some((one) => { const r = one.getBoundingClientRect(); return (r.width > 1 || r.height > 1) && one.checkVisibility({ opacityProperty: true }) }))
    const focusNote = () => h.evaluate((ED) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()); if (ed && !ed.contains(document.activeElement)) ed.editor.view.focus() }, ED)

    let baseline = new Set()
    /** The checks (a), (b), (d) and (e) of one state against the one before it. */
    const judge = async (before, after, { expect = null, lines = true, errorsAt = null } = {}) => {
      const p = []
      if (!after) return ['(d) the note’s editor is gone']
      for (const o of after.overlaps.filter((one) => !baseline.has(one.pair)).slice(0, 4)) p.push(`(a) ${o.pair} overlap, ${o.w}×${o.h} px at ${o.at}`)
      const onWords = (await marginOverWords()).filter((one) => one !== 'no editor')
      if (onWords.length) p.push(`(a) a margin note on words: ${onWords.slice(0, 2).join('; ')}`)
      const wow = (await wordsOverWords()).filter((one) => one !== 'no editor')
      if (wow.length) p.push(`(a) words on words: ${wow.slice(0, 2).join('; ')}`)
      for (const m of after.margins) {
        if (m.inColumn) continue
        if (m.top == null) { p.push(`(b) ${m.key} is not drawn beside its line, ${m.line}`); continue }
        const off = m.top - m.lineTop
        if (m.lineTop != null && (off < -6 || off > 14)) p.push(`(b) ${m.key} stands at y ${r0(m.top)}, ${r0(Math.abs(off))} px ${off > 0 ? 'below' : 'above'} the top of its own line ${m.line} (y ${r0(m.lineTop)})`)
      }
      for (const s of after.stickers) {
        const was = before?.stickers.find((one) => one.key === s.key && one.line === s.line)
        if (!was || was.dx == null) continue
        if (s.dx == null) { p.push(`(b) ${s.key} on ${s.line} is no longer drawn`); continue }
        const dx = s.dx - was.dx, dy = s.dy - was.dy
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) p.push(`(b) ${s.key} moved ${r0(dx)}, ${r0(dy)} px against its own line ${s.line}`)
      }
      if (errorsAt != null) {
        const broke = await stopped()
        if (broke) p.push(`(d) the window stopped: ${broke}`)
        const errors = newErrors(errorsAt)
        if (errors.length) p.push(`(d) page error: ${errors[0].slice(0, 240)}`)
      }
      const d = holdDiff(holdOf(expect ?? before.json), holdOf(after.json), lines)
      if (d) p.push(`(e) ${d}`)
      return p
    }
    /** Every drawn thing and every block that stood still from `a` to `b`, or what moved more than 2 px. */
    const still = (a, b, why) => {
      const p = []
      const at = new Map([...a.things, ...a.blocks].map((one) => [one.key, one]))
      for (const one of [...b.things, ...b.blocks]) {
        const was = at.get(one.key)
        if (!was || ['grip', 'cue'].includes(one.kind)) continue
        const dx = one.l - was.l, dy = one.t - (one.slip ?? 0) - (was.t - (was.slip ?? 0))
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) p.push(`(c) ${one.key} moved ${r0(dx)}, ${r0(dy)} px ${why}`)
      }
      for (const one of a.things) if (!['grip', 'cue'].includes(one.kind) && !b.things.some((x) => x.key === one.key)) p.push(`(c) ${one.key} vanished ${why}`)
      return p.slice(0, 5)
    }
    /** Watches, every frame for `ms`, how far each drawn thing and block strays from where it stood at the start. */
    const watchStill = (ms) => h.evaluate(([ED, ms]) => {
      const read = () => {
        const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
        const out = new Map()
        if (!ed) return out
        const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
        const put = (key, el) => { const r = el.getBoundingClientRect(); if (r.width > 1 && el.checkVisibility({ opacityProperty: true })) out.set(out.has(key) ? `${key}+` : key, { l: r.left, t: r.top }) }
        ed.querySelectorAll('[data-margin-note] .mf-margin-text').forEach((el) => put(`margin “${norm(el.textContent).slice(0, 28)}”`, el))
        ed.querySelectorAll('.mf-quote-credit').forEach((el) => put(`credit “${norm(el.textContent).slice(0, 24)}”`, el))
        ed.querySelectorAll('sup.mf-footnote-ref').forEach((el) => put(`footnote mark ${el.getAttribute('data-footnote-ref')}`, el))
        // A sticker by its place, its scroll glide left out (the survey's sticker check says why).
        ed.querySelectorAll('.hg-sticker[data-sticker], img[data-sticker]').forEach((el) => { put(`sticker ${el.getAttribute('data-sticker')}`, el); const one = out.get(`sticker ${el.getAttribute('data-sticker')}`); if (one) one.t -= new DOMMatrixReadOnly(getComputedStyle(el).transform).m42 })
        ed.querySelectorAll('img:not([data-sticker])').forEach((el) => { if (!el.closest('.ProseMirror-widget, [data-sticker]') && el.getBoundingClientRect().width >= 40) put(`picture “${norm(el.getAttribute('alt')).slice(0, 24)}”`, el) })
        ;[...ed.children].filter((el) => !el.classList.contains('ProseMirror-widget')).forEach((el, i) => put(`block ${i + 1}`, el))
        return out
      }
      const base = read()
      const worst = new Map(), gone = new Set()
      const w = (window.__crowdStill = { done: false, worst: [], gone: [] })
      const t0 = performance.now()
      const tick = () => {
        const now = read()
        for (const [key, was] of base) {
          const one = now.get(key)
          if (!one) { gone.add(key); continue }
          const d = Math.max(Math.abs(one.l - was.l), Math.abs(one.t - was.t))
          if (d > (worst.get(key)?.d ?? 0)) worst.set(key, { d, dx: Math.round(one.l - was.l), dy: Math.round(one.t - was.t) })
        }
        if (performance.now() - t0 < ms) return requestAnimationFrame(tick)
        w.worst = [...worst].filter(([, one]) => one.d > 2).map(([key, one]) => `${key} ${one.dx}, ${one.dy} px`)
        w.gone = [...gone]
        w.done = true
      }
      requestAnimationFrame(tick)
    }, [ED, ms])
    const stillResult = async () => { for (let i = 0; i < 40; i++) { const r = await h.evaluate(() => window.__crowdStill); if (r?.done) return r; await wait(40) } return { worst: [], gone: [] } }

    /** The lines of the note, top to bottom: every line of words and every picture, with a place on each. */
    const linesOf = () => h.evaluate((ED) => {
      const view = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor.view
      const out = []
      view?.state.doc.descendants((node, pos) => {
        // A footnote's own words, at the note's foot: no margin note is offered beside them (the click goes into the footnote).
        const $p = view.state.doc.resolve(pos)
        let footnote = false
        for (let d = $p.depth; d > 0; d--) if ($p.node(d).type.name === 'footnotes') footnote = true
        if (node.isTextblock) { if (node.textContent.trim()) out.push({ pos, words: node.textContent.trim().slice(0, 22), footnote }); return false }
        if (node.type.name === 'image') out.push({ pos, words: `the picture “${String(node.attrs.alt ?? '').slice(0, 16)}”`, image: true })
        return true
      })
      return out
    }, ED)
    /** The line brought into sight; a place on its first line, and the margin's column level with it. */
    const placeOf = (line) => h.evaluate(([ED, line]) => {
      const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
      const dom = ed?.editor.view.nodeDOM(line.pos)
      const el = dom?.nodeType === 1 ? dom : dom?.parentElement
      if (!el) return null
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      const r = el.getBoundingClientRect()
      const notes = [...ed.querySelectorAll('[data-margin-note] .mf-margin-text')].filter((one) => one.checkVisibility() && one.getBoundingClientRect().width > 2).map((one) => one.getBoundingClientRect())
      // With no note on the page yet, the middle of the margin's own column, read as the app reads it (margin-notes.ts
      // `column`). 100px left of the words was the grip's place, not the margin: its “+” added a line under the one
      // beside it and opened the “/” menu there, which read as a click in the margin writing a line into the note
      // (crowd, 18 Dec, “gives him Milton”).
      const column = () => {
        const view = ed.editor.view.dom
        const style = getComputedStyle(view)
        const box = view.getBoundingClientRect()
        const em = parseFloat(style.fontSize) || 16
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
        const words = box.left + parseFloat(style.paddingLeft)
        const prop = (name) => parseFloat(style.getPropertyValue(name)) || 0
        if (view.closest('[data-look-margin]') && style.getPropertyValue('--mf-margin-col').trim()) {
          const left = box.left + (prop('--mf-margin-start') || 0.5) * em
          return (left + Math.min(words, left + ((prop('--mf-margin-col') || 8) - 0.75) * em)) / 2
        }
        const room = prop('--mf-note-room')
        if (!room) return r.left - 100
        const edge = box.left - Math.max(0, prop('--mf-lines-grip') - 0.25 * rem - (4.75 * rem + prop('--mf-lines-extra')))
        return edge - ((0.75 + room) * rem) / 2
      }
      const marginX = notes.length ? notes.reduce((sum, one) => sum + (one.left + one.right) / 2, 0) / notes.length : column()
      return line.image ? { x: (r.left + r.right) / 2, y: r.top + r.height / 2, marginX } : { x: r.left + 14, y: r.top + Math.min(12, r.height / 2), marginX }
    }, [ED, line])

    /** The lines a person drags, in order: each list item, each block of its own, the columns' row, a picture. */
    const unitsOf = () => h.evaluate((ED) => {
      const view = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.view
      const doc = view.state.doc
      const count = (w) => { let n = 0; doc.descendants((one) => { if (one.isText && one.text.includes(w)) n++ }); return n }
      const wordsIn = (node) => { let w = null; node.descendants((one) => { if (w) return false; if (one.isText && one.text.trim().length >= 6) w = one.text.trim().slice(0, 20); return !w }); return w && count(w) === 1 ? w : null }
      const side = (node) => { let yes = !!(node.attrs?.margin || node.attrs?.stickers?.length); node.descendants((one) => { if (one.attrs?.margin || one.attrs?.stickers?.length || ['footnoteReference', 'citation', 'image'].includes(one.type.name)) yes = true; return !yes }); return yes }
      const out = []
      let parent = 0
      doc.forEach((node) => {
        parent++
        const t = node.type.name
        if (['bulletList', 'orderedList', 'taskList'].includes(t)) node.forEach((item, _o, i) => { const w = wordsIn(item); if (w) out.push({ key: w, words: w, side: side(item), parent, quote: /^[“"]/.test(w), listEnd: i === node.childCount - 1 }) })
        else if (t === 'columns') out.push({ key: 'the columns', kind: 'columns', side: true, parent })
        else if (t === 'image') out.push({ key: 'the picture', kind: 'image', side: true, parent })
        else if (!['footnotes', 'horizontalRule'].includes(t)) { const w = wordsIn(node); if (w) out.push({ key: w, words: w, side: side(node), parent, quote: t === 'blockquote' }) }
      })
      return out
    }, ED)
    /** The units in the order the note holds them now. */
    const orderOf = (units) => h.evaluate(([ED, units]) => {
      const doc = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.state.doc
      const at = {}
      for (const u of units) {
        let pos = null
        doc.descendants((node, p) => { if (pos != null) return false; if (u.words ? node.isText && node.text.includes(u.words) : node.type.name === u.kind) pos = p; return pos == null })
        at[u.key] = pos ?? 1e9
      }
      return units.map((u) => u.key).filter((k) => at[k] < 1e9).sort((a, b) => at[a] - at[b])
    }, [ED, units])
    // The whole row by its own grip: the pointer in the gap by its top, the grip then standing at the row's left edge.
    // The row is taller than the window: centred, its top stood under the pane's own top, where the pointer was over the
    // pane and not the note and the grip went as it was reached (crowd, 18 Dec). A person scrolls its top into sight first.
    const ROW = { kind: 'columns', at: async () => h.evaluate((ED) => {
      const el = [...document.querySelectorAll(`${ED} .mf-columns-row`)].find((one) => one.checkVisibility())
      el.scrollIntoView({ block: 'start', behavior: 'instant' })
      let pane = el.parentElement
      while (pane && !/auto|scroll/.test(getComputedStyle(pane).overflowY)) pane = pane.parentElement
      pane?.scrollBy({ top: -Math.round(window.innerHeight / 4), behavior: 'instant' })
      const row = el.getBoundingClientRect()
      // In the gap beside the resize line, where only the row is under the pointer: left of the row the editor reads the
      // left column's first line (the picture, then its caption, were carried instead and the row folded, 18 Dec).
      const first = el.querySelector(':scope > .mf-column').getBoundingClientRect()
      return { x: first.right + 4, y: row.top + 8, band: { top: row.top - 30, bottom: row.top + 40 } }
    }, ED) }
    const specOf = (u) => (u.kind === 'columns' ? ROW : u.kind ? { kind: u.kind } : { words: u.words })
    /** Where a person lets go: on the top or bottom edge of a line, or in the gap over or under the columns' row. */
    const aim = (u, side) => async () => {
      if (u.kind !== 'columns') return beside(specOf(u), side)()
      const b = await find(specOf(u))
      // Gone from the note (a step before took the row apart): said as that, not as a script error.
      if (!b) throw new Error('no columns to aim at: the row is gone from the note')
      if (side !== 'above') return { x: b.left + 40, y: b.bottom + 6 }
      // Over the row: its top brought into sight first, as for its grip (ROW). Centred, the tall row's top stood under the
      // pane's own top, and held there the pointer scrolled the note under it, so the place moved on from the gap over
      // the row to the line before the last quote (crowd, 18 Dec: “He wrote” let go one line too high).
      const { y } = await ROW.at()
      return { x: b.left + 40, y: y - 8 - 6 }
    }
    const moveIn = (order, keys, target, side) => {
      const out = order.filter((k) => !keys.includes(k))
      let at = out.indexOf(target)
      if (at < 0) return null
      if (side === 'below') at++
      out.splice(at, 0, ...keys)
      return out
    }
    const short = (order) => order.map((k) => `“${k.slice(0, 12)}”`).join(' ')

    /** Pressed on its grip (or on the picture's own body, `body`: 'top' or 'bottom' half), carried to `to`, let go. */
    /** QA_DEBUG: what stands at a point, the grip shown and its block, and what is picked. */
    const debugAt = (label, x, y) => DEBUG ? h.evaluate(([ED, x, y]) => {
      const name = (el) => el ? `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}` : ''}` : 'nothing'
      const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
      const view = ed?.editor.view
      const under = document.elementFromPoint(x, y)
      let block = under
      while (block && block.parentElement && block.parentElement !== view?.dom) block = block.parentElement
      const grip = document.querySelector('[data-open] .tiptap-drag-handle.is-shown')
      const g = grip?.getBoundingClientRect()
      const level = g ? document.elementsFromPoint(Math.max((view?.dom.getBoundingClientRect().left ?? 0) + 30, 0), (g.top + g.bottom) / 2).find((one) => one.parentElement === view?.dom) : null
      const sel = view?.state.selection
      return {
        under: name(under), block: block && view?.dom.contains(block) ? `${name(block)} “${(block.textContent ?? '').trim().slice(0, 24)}”` : 'outside the note',
        grip: g ? { left: Math.round(g.left), top: Math.round(g.top), height: Math.round(g.height), tight: grip.hasAttribute('data-tight'), seam: grip.hasAttribute('data-seam'), level: level ? `“${(level.textContent ?? '').trim().slice(0, 24)}”` : null } : 'none shown',
        picked: [...(ed?.querySelectorAll('.mf-block-picked') ?? [])].map((one) => `“${(one.textContent ?? '').trim().slice(0, 20)}”`),
        selection: sel ? `${sel.constructor.name} ${sel.from}-${sel.to}` : null,
      }
    }, [ED, x, y]).then((one) => console.log(`DEBUG ${label}: ${JSON.stringify(one)}`)) : null
    /** QA_DEBUG: the app's own steps of the carry since the last read, a run of the same aim said once. */
    const debugLog = (label) => DEBUG ? h.evaluate(() => { const log = window.__qaCarryLog ?? []; window.__qaCarryLog = []; return log }).then((log) => {
      const out = []
      for (const one of log) { const key = JSON.stringify({ ...one, t: 0 }); if (out.at(-1)?.key !== key) out.push({ key, one }) }
      console.log(`DEBUG ${label}: ${out.length ? '' : 'the app logged nothing (no grip press, no drag start, no carry)'}`)
      for (const { one } of out.slice(-40)) console.log(`DEBUG   ${JSON.stringify(one)}`)
    }) : null
    async function haul(spec, to, { body = null } = {}) {
      // The press's own events as the window heard them last (bubbling, so whether anything refused them is known): a
      // picture taken by its body that never began to be carried says here whether its drag ever started.
      if (DEBUG) await h.evaluate(() => {
        window.__qaCarryLog = []
        if (window.__qaHeard) return
        window.__qaHeard = true
        const name = (el) => el instanceof Element ? `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''}` : String(el)
        for (const type of ['pointerdown', 'mousedown', 'dragstart', 'pointercancel', 'selectstart']) window.addEventListener(type, (event) => window.__qaCarryLog?.push({ at: `window heard ${type}`, on: name(event.target), refused: event.defaultPrevented, draggable: event.target instanceof HTMLElement ? event.target.draggable : null }))
      })
      if (!(await find(spec))) throw new Error(`no ${spec.words ? `“${spec.words}”` : spec.kind} to carry`)
      await frame()
      const at = await find(spec)
      let sx, sy
      if (body) {
        sx = (at.left + at.right) / 2; sy = at.top + (at.bottom - at.top) * (body === 'top' ? 0.25 : 0.75)
        await h.mouse.move(sx, sy, { steps: 3 }); await wait(150)
      } else {
        const point = spec.at ? await spec.at(at) : spec.words ? { x: at.x + 20, y: at.y } : { x: (at.left + at.right) / 2, y: at.top + Math.min(12, (at.bottom - at.top) / 2) }
        await h.mouse.move(point.x, point.y, { steps: 3 })
        try {
          ;({ x: sx, y: sy } = await reachGrip(h, point.band ?? { top: (at.line?.top ?? at.top) - 40, bottom: (spec.words ? at.line?.bottom ?? at.bottom : at.bottom) + 40 }))
        } catch (error) {
          await debugAt(`grip not reached, the pointer at ${Math.round(point.x)},${Math.round(point.y)}`, point.x, point.y)
          throw error
        }
        await wait(80)
      }
      await debugAt(`press at ${Math.round(sx)},${Math.round(sy)}${body ? ` (the ${body} half)` : ''}`, sx, sy)
      const shownBefore = ((await survey())?.things ?? []).filter((one) => one.kind === 'margin').map((one) => one.key)
      await h.mouse.down()
      const target = await to()
      let sign = false, lifted = false, mid = null
      for (let i = 1; i <= 12; i++) {
        await h.mouse.move(sx + ((target.x - sx) * i) / 12, sy + ((target.y - sy) * i) / 12, { steps: 2 }); await wait(30)
        if (!lifted) lifted = await h.evaluate(() => document.documentElement.hasAttribute('data-block-carry'))
        if (i >= 9 && !sign) sign = await dropSign()
        if (i === 10) mid = await survey()
      }
      await wait(400)
      if (!sign) sign = await dropSign()
      await h.mouse.up(); await wait(550)
      await debugLog(`the carry, let go at ${Math.round(target.x)},${Math.round(target.y)} (lifted ${lifted}, drop place shown ${sign})`)
      return { sign, lifted, mid, shownBefore }
    }

    let pendingSave = null
    /** The saved copy, read back from the book: it must have caught up with what was on screen at the last step's end. */
    const settleSave = async (N) => {
      if (!pendingSave) return
      const { label, json } = pendingSave
      pendingSave = null
      const want = holdOf(json)
      let got = null
      for (let i = 0; i < 10; i++) {
        // The note's own saved copy: a page of Writing is a note since 18 Dec, and the `item` read asks gems only.
        const item = await h.evaluate((id) => window.api.captures.get(id), N.id).catch(() => null)
        got = item?.body ? holdOf(item.body) : null
        if (got && !holdDiff(want, got)) return
        await wait(250)
      }
      check(`crowd · ${N.title} · ${label}: (e) the saved copy`, false, got ? `2.5 s on, the saved copy differs from the page: ${holdDiff(want, got)}` : 'the saved copy could not be read')
    }
    const report = (N, label, problems, json) => {
      const list = [...new Set(problems)]
      check(`crowd · ${N.title} · ${label}`, list.length === 0, list.join(' || '))
      if (json) pendingSave = { label, json }
    }

    /** One drag and its checks; then ⌘Z (the lines back as they were) and ⇧⌘Z (the drop back). `restore`: a last ⌘Z. */
    async function dragStep(N, label, spec, to, want, { body = null, carried = [], restore = false, pick = null } = {}) {
      if (!room(`${N.title} · ${label}`)) return
      await settleSave(N)
      const errorsAt = c.errors.length
      await park()
      const before = await survey()
      const orderBefore = await orderOf(N.units)
      const p = []
      let got = null
      try {
        if (pick) await pick()
        got = await haul(spec, to, { body })
      } catch (error) { p.push(`could not do it: ${error.message.split('\n')[0]}`); await h.mouse.up().catch(() => {}) }
      await putAway(); await park()
      const after = await survey()
      const orderAfter = await orderOf(N.units)
      if (got) {
        if (!got.lifted) p.push('(drop) it did not lift: no carry began')
        if (!got.sign) p.push('(drop) no drop line or place showed while carrying')
        if (got.mid) {
          const owned = (key) => before?.margins.some((m) => m.key === key && carried.some((w) => m.line.includes(w.slice(0, 12))))
          const gone = got.shownBefore.filter((key) => !owned(key) && !got.mid.things.some((one) => one.key === key))
          if (gone.length) p.push(`(c) vanished mid-drag: ${gone.slice(0, 3).join('; ')}`)
          for (const o of got.mid.overlaps.filter((one) => !baseline.has(one.pair) && !one.kinds.includes('grip') && !one.kinds.includes('cue')).slice(0, 2)) p.push(`(a) mid-drag: ${o.pair} overlap, ${o.w}×${o.h} px at ${o.at}`)
        }
      }
      const wanted = want(orderBefore)
      if (got && wanted && orderAfter.join('|') !== wanted.join('|')) p.push(`(drop) not where it was dropped: the lines run ${short(orderAfter)}, wanted ${short(wanted)}`)
      p.push(...(await judge(before, after)))
      await dragShot(`${N.title.slice(0, 16)}-${label}`)
      // ⌘Z: the lines as they were, every side thing on its own line again.
      await focusNote(); await h.keyboard.press('Meta+z'); await wait(450); await park()
      const undone = await survey()
      const orderUndone = await orderOf(N.units)
      if (orderUndone.join('|') !== orderBefore.join('|')) p.push(`(⌘Z) the lines did not come back: ${short(orderUndone)}, were ${short(orderBefore)}`)
      p.push(...(await judge(before, undone)).map((one) => `after ⌘Z ${one}`))
      // ⇧⌘Z: the drop again.
      await focusNote(); await h.keyboard.press('Meta+Shift+z'); await wait(450); await park()
      const redone = await survey()
      const orderRedone = await orderOf(N.units)
      if (orderRedone.join('|') !== orderAfter.join('|')) p.push(`(⇧⌘Z) the drop did not come back: ${short(orderRedone)}, the drop left ${short(orderAfter)}`)
      p.push(...(await judge(after, redone, { expect: before.json, errorsAt })).map((one) => `after ⇧⌘Z ${one}`))
      let last = redone
      if (restore) {
        await focusNote(); await h.keyboard.press('Meta+z'); await wait(450); await park()
        last = await survey()
        const back = await orderOf(N.units)
        if (back.join('|') !== orderBefore.join('|')) p.push(`(⌘Z) once more did not put the lines back: ${short(back)}`)
      }
      report(N, label, p, last?.json)
    }

    /** A key step: `keys` pressed with the caret at the start or end of the line holding `words`; then ⌘Z takes it back. */
    async function keyStep(N, label, words, where, keys) {
      if (!room(`${N.title} · ${label}`)) return
      await settleSave(N)
      const errorsAt = c.errors.length
      await park()
      const before = await survey()
      const p = []
      try {
        const at = await h.evaluate(([ED, words, where]) => {
          const view = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility()).editor.view
          let hit = null
          view.state.doc.descendants((node, pos) => { if (hit != null) return false; if (node.isText && node.text.includes(words)) hit = pos; return hit == null })
          if (hit == null) return null
          const $p = view.state.doc.resolve(hit)
          const pos = where === 'end' ? $p.end() : $p.start()
          const dom = view.domAtPos(pos).node
          ;(dom.nodeType === 1 ? dom : dom.parentElement)?.scrollIntoView({ block: 'center', behavior: 'instant' })
          const r = view.coordsAtPos(pos)
          return { x: where === 'end' ? r.left - 2 : r.left + 2, y: (r.top + r.bottom) / 2 }
        }, [ED, words, where])
        if (!at) throw new Error(`no “${words}” in the note`)
        await frame()
        await h.mouse.click(at.x, at.y); await wait(120)
        await h.keyboard.press(where === 'end' ? 'Meta+ArrowRight' : 'Meta+ArrowLeft')
        // QA_DEBUG: the page's blocks and notes, where the caret is, and every change the keys made, step by step.
        const keyDebug = (label) => DEBUG ? h.evaluate(([ED, label]) => {
          const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())
          const { state } = ed.editor.view
          const words = (node) => node.textContent.replace(/\s+/g, ' ').slice(0, 18)
          const outline = []
          state.doc.forEach((node, off) => {
            outline.push(`${off} ${node.type.name}${node.attrs.margin ? ` [${node.attrs.margin.slice(0, 12)}]` : ''} “${words(node)}”`)
            if (/List$/.test(node.type.name)) node.forEach((item, at) => outline.push(`  ${off + 1 + at} ${item.type.name}${item.attrs.margin ? ` [${item.attrs.margin.slice(0, 12)}]` : ''} “${words(item)}” (${item.childCount} in it)`))
          })
          const $f = state.selection.$from
          const path = Array.from({ length: $f.depth + 1 }, (_, d) => $f.node(d).type.name).join(' > ')
          if (label === 'before') {
            window.__qaKeySteps = []
            const brief = (tr, by) => ({ by, steps: tr.steps.map((one) => { const j = one.toJSON(); if (j.slice) j.slice = JSON.stringify(j.slice).slice(0, 160); return j }), metas: Object.keys(tr.meta ?? {}).slice(0, 6) })
            const watch = ({ transaction, appendedTransactions }) => window.__qaKeySteps.push(brief(transaction, 'key'), ...(appendedTransactions ?? []).map((one) => brief(one, 'appended')))
            ed.editor.off('transaction', window.__qaKeyWatch); window.__qaKeyWatch = watch; ed.editor.on('transaction', watch)
          }
          const steps = label === 'before' ? [] : (window.__qaKeySteps ?? [])
          if (label !== 'before') ed.editor.off('transaction', window.__qaKeyWatch)
          return { sel: `${state.selection.constructor.name} ${state.selection.from}-${state.selection.to} in ${path} at ${$f.parentOffset}`, outline, steps }
        }, [ED, label]).then((one) => { console.log(`DEBUG key ${label}: ${one.sel}`); for (const line of one.outline) console.log(`DEBUG   ${line}`); for (const st of one.steps) console.log(`DEBUG   tr ${JSON.stringify(st)}`) }) : null
        await keyDebug('before')
        for (const key of keys) { await h.keyboard.press(key); await wait(120) }
        await wait(350)
        await keyDebug(`after ${keys.join(' ')}`)
      } catch (error) { p.push(`could not do it: ${error.message.split('\n')[0]}`) }
      await park()
      const after = await survey()
      // A join may carry a line's own things onto the line it joins: what is kept counts, not which line holds it.
      p.push(...(await judge(before, after, { lines: keys[0] !== 'Backspace' })))
      await focusNote(); await h.keyboard.press('Meta+z'); await wait(450); await park()
      const undone = await survey()
      p.push(...(await judge(before, undone, { errorsAt })).map((one) => `after ⌘Z ${one}`))
      if (undone && before && undone.json !== before.json) p.push(`(⌘Z) the note did not come back as it was: ${diff(before.json, undone.json)}`)
      report(N, label, p, undone?.json)
    }

    /** ⌘K, the title typed, its row clicked, as a person opens a page; the open message only if ⌘K did not list it. */
    async function openNote(N) {
      await putAway()
      await h.keyboard.press('Meta+k'); await wait(450)
      await type(N.title.slice(0, 40))
      // Its row waited for, as a person waits for the list to answer, never read once at a fixed 900 ms: with the Mac's
      // load at 200 the list had not answered yet, and the note was opened behind ⌘K's back (crowd, 18 Dec).
      const row = h.locator(`div[aria-label="Search"] [data-drag-open$=":${N.id}"]`).first()
      if (await row.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) await row.click({ timeout: 15000 })
      else { console.log(`NOTE  crowd: ⌘K did not list “${N.title}”; opened by the open message instead`); await h.keyboard.press('Escape'); await wait(250); await c.send('capture', N.id) }
      await h.waitForFunction(([ED, words]) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor?.state.doc.textContent.includes(words), [ED, N.words], { timeout: 8000 })
      await wait(1200)
    }

    const NOTES = [
      // The owner's note: two quote credits in the margin, a hand, quotes as list items. Every drag, all four ways.
      { title: 'What a commonplace book is', words: 'Seneca', share: 0.45, full: true },
      // A picture over the words, footnotes, citations, people: the picture by both halves, the cited lines up and down.
      { title: "The creature's three books", words: 'satchel', share: 0.45 },
      // Stickers, two credits, a hand, a picture in a column beside words: the window made narrow and wide here.
      { title: "Mnemosyne's problem: how memory fades", words: 'Pieria', share: 1, resize: true },
    ]
    // Writing's notes (pages were their own kind until 18 Dec, and `items` 'article' now lists none).
    const pages = (await c.writing()) ?? []
    for (const N of NOTES) {
      N.id = pages.find((one) => one.title === N.title)?.id
      const left = END - Date.now()
      deadline = Date.now() + left * N.share
      if (!N.id) { check(`crowd · ${N.title}: the sandbox has this page`, false, `pages: ${pages.map((one) => one.title).slice(0, 20).join(' | ')}`); continue }
      try { await openNote(N) } catch (error) { check(`crowd · ${N.title}: opened by ⌘K`, false, error.message.split('\n')[0]); continue }
      N.units = await unitsOf()
      console.log(`NOTE  crowd: ${N.title}: ${N.units.length} lines to drag: ${N.units.map((u) => `${u.key}${u.side ? '*' : ''}`).join(' | ')}`)

      // --- as it opens: what already overlaps is the baseline; any of it but a sticker's is a FAIL of its own.
      await park()
      const opened = await survey()
      baseline = new Set(opened.overlaps.map((one) => one.pair))
      const meant = opened.overlaps.filter((one) => one.kinds.includes('sticker'))
      if (meant.length) console.log(`NOTE  crowd: ${N.title}: stuck on as it opens: ${meant.map((one) => one.pair).join('; ')}`)
      const atOpen = await judge(null, opened, { expect: opened.json, errorsAt: 0 })
      for (const o of opened.overlaps.filter((one) => !one.kinds.includes('sticker'))) atOpen.unshift(`(a) ${o.pair} overlap, ${o.w}×${o.h} px at ${o.at}`)
      report(N, 'as it opens', atOpen, null)
      await dragShot(`${N.title.slice(0, 16)}-opened`)

      // --- every line hovered, top to bottom: nothing else moves, nothing vanishes, nothing lands on anything.
      const lines = await linesOf()
      for (const [i, line] of lines.entries()) {
        if (i >= 40 || !room(`${N.title} · hover “${line.words}”`)) break
        const errorsAt = c.errors.length
        const at = await placeOf(line)
        if (!at) continue
        await frame()
        const before = await survey()
        await watchStill(500)
        await h.mouse.move(at.x, at.y, { steps: 4 })
        const seen = await stillResult()
        const after = await survey()
        const p = [...seen.worst.slice(0, 4).map((one) => `(c) ${one} while hovered`), ...seen.gone.slice(0, 3).map((one) => `(c) ${one} vanished while hovered`)]
        p.push(...(await judge(before, after, { errorsAt })))
        report(N, `hover “${line.words}”`, p, null)
      }

      // --- a click in the margin beside every line, then Esc: no stray note kept, nothing moved, nothing on anything.
      for (let i = 0; i < Math.min(40, lines.length); i++) {
        const now = await linesOf()
        const line = now[i]
        // Beside a footnote's words the click is an ordinary one into the footnote, and Esc there goes back to its mark up
        // the page, as it is meant to (extensions/footnotes.ts): the page scrolling to the mark read as every footnote
        // mark, citation and the picture moving 265 and 429 px (crowd, 18 Dec, “Chapter 15 in the 1831”).
        if (!line || line.image || line.footnote) continue
        if (!room(`${N.title} · click in the margin beside “${line.words}”`)) break
        const errorsAt = c.errors.length
        const at = await placeOf(line)
        if (!at) continue
        await park()
        const before = await survey()
        const laidBefore = await laidOut()
        const p = []
        await h.mouse.click(at.marginX, at.y); await wait(300)
        const open = await survey()
        const laidOpen = await laidOut()
        p.push(...(await judge(before, open, { lines: true })).filter((one) => one.startsWith('(a)') || one.startsWith('(b)')).map((one) => `with the click in: ${one}`))
        await h.keyboard.press('Escape'); await wait(300); await park()
        const after = await survey()
        p.push(...still(before, after, 'after the click and Esc'))
        p.push(...(await judge(before, after, { errorsAt })))
        // Moved: what the page did, so the log names the cause, not only the things that moved (crowd, 18 Dec: 92px
        // and a line 28px taller beside “gives him Milton”, with nothing in the log to say which).
        if (p.length) console.log(`NOTE  crowd: ${N.title} · margin click beside “${line.words}”: before ${JSON.stringify(laidBefore)} || open ${JSON.stringify(laidOpen)} || after Esc ${JSON.stringify(await laidOut())}`)
        report(N, `click in the margin beside “${line.words}”, then Esc`, p, after?.json !== before?.json ? after?.json : null)
      }

      // --- Return at the end of a quote, and ⌫ at the start of the line after a quote.
      const q = N.units.findIndex((u, i) => u.quote && u.listEnd && N.units[i + 1]?.words)
      const quote = N.units[q], next = N.units[q + 1]
      if (quote) {
        await keyStep(N, `Return at the end of the quote “${quote.words}”`, quote.words, 'end', ['Enter'])
        await keyStep(N, `⌫ at the start of “${next.words}”, the line after the quote`, next.words, 'start', ['Backspace'])
      } else console.log(`LEFT  crowd: ${N.title}: no quote with a line after it, so no Return or ⌫ beside one`)

      // --- the window narrower and wider, once.
      if (N.resize) for (const [w, hh] of [[1000, 760], [1440, 900]]) {
        if (!room(`${N.title} · the window made ${w}×${hh}`)) break
        await settleSave(N)
        const errorsAt = c.errors.length
        const before = await survey()
        await c.size(w, hh); await wait(900); await park()
        const after = await survey()
        const p = await judge(before, after, { errorsAt })
        const side = await sideways(); if (side) p.push(`(a) ${side}`)
        report(N, `the window made ${w}×${hh}`, p, null)
        await dragShot(`${N.title.slice(0, 16)}-window-${w}`)
      }

      // --- a picture taken by its bottom half, then by its top half.
      const picUnit = N.units.findIndex((u) => u.kind === 'image')
      const hasPicture = (await linesOf()).some((one) => one.image)
      if (picUnit >= 0) {
        const u = N.units[picUnit], after1 = N.units[picUnit + 1], before1 = N.units[picUnit - 1]
        const [side, target] = after1 ? ['below', after1] : ['above', before1]
        await dragStep(N, `the picture taken by its bottom half, one place ${side === 'below' ? 'down' : 'up'}`, specOf(u), aim(target, side), (o) => moveIn(o, [u.key], target.key, side), { body: 'bottom', carried: [] })
        const back = side === 'below' ? ['above', target] : ['below', target]
        await dragStep(N, `the picture taken by its top half, back where it was`, specOf(u), aim(back[1], back[0]), (o) => moveIn(o, [u.key], back[1].key, back[0]), { body: 'top', carried: [] })
      } else if (hasPicture && N.units.length) {
        const top = N.units[0]
        for (const half of ['bottom', 'top']) await dragStep(N, `the picture in the columns taken by its ${half} half, to the top of the note`, { kind: 'image' }, aim(top, 'above'), () => null, { body: half, restore: true })
      }
      // A line in the right-hand column by its own grip, in the gap beside its words: reached and pressed there, it lifts
      // and shows where it will land (the resize line keeps only the gap's centre). Laid over the
      // whole gap, the resize strip came over that grip as the hand reached it; at its usual place the grip stood on the
      // painting in the left column (crowd, 18 Dec).
      const right = await h.evaluate((ED) => { const col = [...document.querySelectorAll(`${ED} .mf-columns-row > .mf-column + .mf-column`)].find((one) => one.checkVisibility()); const w = col?.querySelector('p')?.textContent.trim().slice(0, 20); return w && w.length >= 6 ? w : null }, ED)
      if (right && N.units.length) {
        const top = N.units[0]
        await dragStep(N, `“${right}” in the right-hand column, by its grip in the gap, to the top of the note`, { words: right }, aim(top, 'above'), () => null, { restore: true })
      }

      // --- two lines picked together (a click on one's grip, ⇧ and a click on the next one's) and carried as one.
      const pair = N.units.findIndex((u, i) => i > 0 && u.words && N.units[i + 1]?.words && N.units[i + 1].parent === u.parent)
      if (pair > 0) {
        const a = N.units[pair], b = N.units[pair + 1], top = N.units[0]
        const pick = async () => {
          for (const [u, shift] of [[a, false], [b, true]]) {
            await find(specOf(u)); await frame()
            const again = await find(specOf(u))
            await h.mouse.move(again.x + 20, again.y, { steps: 3 })
            const g = await reachGrip(h, { top: (again.line?.top ?? again.top) - 40, bottom: (again.line?.bottom ?? again.bottom) + 40 })
            if (shift) await h.keyboard.down('Shift')
            await h.mouse.click(g.x, g.y); await wait(200)
            if (shift) await h.keyboard.up('Shift')
            // A plain click on a grip picks its line and opens its menu, which holds the grip still beside that line
            // (haligtree-editor.tsx, lockDragHandle) so the menu never wanders: a person shuts it with Esc before going for
            // the next line's grip. Left open, the grip never came to the next line (crowd, 18 Dec: “no grip showed beside
            // it”, the grip's middle still by the first line).
            if (!shift) { await h.keyboard.press('Escape'); await wait(200) }
          }
          const after = await find(specOf(a))
          if (after) await debugAt('after the pick, over the first picked line', after.x + 20, after.y)
          const picked = await h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.querySelectorAll('.mf-block-picked').length ?? 0, ED)
          if (picked < 2) throw new Error(`two lines were not picked: ${picked} wear the picked box after a click on one grip and ⇧ and a click on the next`)
        }
        await dragStep(N, `“${a.words}” and “${b.words}” picked together and carried to the top`, specOf(a), aim(top, 'above'), (o) => moveIn(o, [a.key, b.key], top.key, 'above'), { carried: [a.words, b.words], restore: true, pick })
        // ⌘Z puts the pick back with the lines (extensions/picked-blocks.ts): let go of it with Esc, as a person does, or
        // each line's own carry after it took both (crowd, 18 Dec: “Left to itself” one place up carried two lines).
        await focusNote(); await h.keyboard.press('Escape'); await wait(200)
      }

      // --- each line by its grip: one place up, one place down (in full: then to the top, and back where it was).
      const units = N.full ? N.units : N.units.filter((u) => u.side && u.kind !== 'image')
      for (const u of units) {
        const i = N.units.indexOf(u)
        const prev = N.units[i - 1], next = N.units[i + 1], first = N.units[0], spec = specOf(u)
        const carried = u.words ? [u.words] : []
        const go = (label, target, side) => dragStep(N, label, spec, aim(target, side), (o) => moveIn(o, [u.key], target.key, side), { carried })
        if (prev) {
          await go(`“${u.key}” one place up`, prev, 'above')
          await go(`“${u.key}” one place down`, prev, 'below')
        } else if (next) {
          await go(`“${u.key}” one place down`, next, 'below')
          await go(`“${u.key}” one place up`, next, 'above')
        }
        if (N.full && i > 0) {
          await go(`“${u.key}” to the top`, first, 'above')
          if (next) await go(`“${u.key}” back where it was`, next, 'above')
          else await go(`“${u.key}” back where it was`, prev, 'below')
        }
      }
      await settleSave(N)
    }
    check('crowd: every step ran inside the run’s time', skipped.length === 0, `${skipped.length} steps not run, from “${skipped[0] ?? ''}”: raise QA_BUDGET or split the notes`)
  }

  check('no page errors in the whole walk', !newErrors(0).length, newErrors(0).slice(0, 3).join(' / ').slice(0, 400))
} catch (error) {
  check('ran to the end', false, error.message.split('\n').slice(0, 3).join(' | '))
  await shot('stopped')
} finally {
  console.log(`NOTE  time: ${ONLY.join(',')} took ${Math.round((Date.now() - started) / 1000)}s`)
  await c.close()
}
done()
