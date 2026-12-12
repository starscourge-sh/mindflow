// Everything together: a power user turns on, one after another, every setting and look that changes how a note is
// drawn or edited, keeps writing in the note between each, then turns them off again in another order, and tries the
// note in a narrow window and a wide one. Each feature has its own probe with everything else at its default; this one
// is the pairs and the piles (the owner, 12 Dec: "why dont we have comprensive tests that actually mimmic reals usage
// and a user turning on different (all features) and using them together and proceeding to turnning some of them off").
//
// What changes how a note is drawn or edited, read from the code (12 Dec), and how a person reaches each here:
//   App settings (main/haligtree.ts DEFAULTS, Settings › Writing and Appearance):
//     line numbers (⌘K “Turn line numbers on”), Relative (Settings), Vim keys and Jump by line numbers (Settings),
//     typewriter scrolling (⌘K), Dim all but the current line (Settings), Fold headings (on, as it starts),
//     Properties above or beside (Settings), Page width narrow / wide / full (Settings and the note's “…” row),
//     Paper plain / dots / grid and its rule under the title (Settings), Contents style rail or lines (Settings),
//     Text font and Heading font (Settings), Text size and Text and controls size (Settings' sliders, by keys),
//     light and dark (Settings' theme tiles).
//   The note's “…” › Look (note-extras.tsx, page-looks.tsx `pageLookLines`, scrapbook.tsx):
//     Subject and date, Margin, Book furniture, Pictures' palette (Sepia), Scrapbook look, Links and mentions in a band
//     or on full paper, Contents always open or when pointed at, Reading time left, Show details, Quiet room.
//   Dictionary entry: only on a word, so a sandbox word is opened with everything above still on.
//   Window: a narrow one (720) and a wide one (2000).
// Not here, with why: spellcheck, dates lit, math as you type, highlights and tag look change words' colour or a
// squiggle, never where anything stands; Style (soft, brutal, paper) is the whole app's and has its own probe.
//
// After EVERY step the same look (`look`):
//   - nothing drawn over the note's words: line numbers, the grip, margin notes and source, the form head, the
//     furniture, the property strip, the contents rail, the dictionary entry (boxes compared with what shows of the
//     words' own boxes; in the quiet room, what the page keeps under the room's sheet is noted)
//   - the controls floating at the pane's foot on pills of their own (Vim's chip, the count, “Top”, “New”) may cover
//     words scrolling under them, as the capture bar does, but never the line being written on or the word just typed
//   - the form's “subject :” over the title it names, with the note at its top
//   - with Vim on, its word says Insert while typing, in sight on its chip at the end of the note
//   - the words inside the page and the window, none cut off on the right
//   - one thing on the right edge says where you are when scrolled: the scroll bar or the rail, never both, never more
//   - no page or console errors
//   - the editor still works: a word typed at the end shows, ⌘Z (Vim: u) takes it back, every other block unchanged
//   - a picture of the step in QA_SHOTS (together-NN-step.png)
// Set up as a person would, nothing behind the app's back (the owner, 12 Dec: "the fear is that your tests run well
// because you rig the game and data before they begin"): every setting by Settings, ⌘K or the note's menus, the note
// written by keys, a paste and “/”. The stand-ins left, each a seam no probe may touch for real: the clipboard (a paste
// event carrying its data, qa/pasteboard.mjs, never the Mac's own), the window's size (set by the main process, as
// the person drags it), and the app is the sandbox book (its own example notes, made by the app as it opens).
// Settings and the note are only READ directly, to check.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/together-looks.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { readFileSync } from 'node:fs'
import { paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h, v } = c
const shots = process.env.QA_SHOTS
const wait = (ms) => h.waitForTimeout(ms)
const ED = '[data-open] .tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain):not([data-first-screen])'
const started = Date.now()

// The note, written as a person writes one (nothing set up behind the app's back; the owner, 12 Dec: "tests dont
// artificially set their data up"): the floating “New”, the title typed, a property typed as `Status:: Reading`, the body
// pasted from another note (a paste event carrying its words and HTML, qa/pasteboard.mjs), a picture pasted as a file,
// and a callout made from “/”. Long enough to scroll several screens.
const words = (n) => `<p>Paragraph ${n} of the long walk: the reader keeps going down the page, past lists and tables and pictures, and the words wrap over several lines in a narrow column so there is something to measure against every ornament the page can draw beside them.</p>`
const taskLi = (text, checked, inner = '') => `<li data-type="taskItem" data-checked="${checked}"><p>${text}</p>${inner}</li>`
const BODY = [
  words(1), words(2),
  '<h2>Lists</h2>',
  '<ul><li><p>A bullet</p><ul><li><p>A bullet inside it</p><ul><li><p>And one more inside</p></li></ul></li></ul></li><li><p>A second bullet</p></li></ul>',
  '<ol><li><p>One</p></li><li><p>Two</p></li></ol>',
  `<ul data-type="taskList">${taskLi('A task with subtasks', false, `<ul data-type="taskList">${taskLi('A done subtask', true)}${taskLi('An open subtask', false)}</ul>`)}${taskLi('A task alone', false)}</ul>`,
  words(3),
  '<h2>Code and tables</h2>',
  `<pre><code class="language-js">// a block of code\nfunction orbit(radius, speed) {\n  return radius * speed * ${'2 * Math.PI * '.repeat(6)}1\n}</code></pre>`,
  `<table>${[0, 1, 2, 3].map((r) => `<tr>${[0, 1, 2, 3].map((k) => (r ? `<td><p>r${r}c${k} ${k === 3 ? 'Supercalifragilisticexpialidociousantidisestablishmentarianism' : 'word '.repeat(r + k)}</p></td>` : `<th><p>Column ${k + 1}</p></th>`)).join('')}</tr>`).join('')}</table>`,
  words(4),
  '<h2>Quotes and pictures</h2>',
  '<blockquote><p>A quote, set apart from the words around it, long enough to wrap onto a second line in a narrow page.</p></blockquote>',
  '<h3>The end</h3>',
  words(5), words(6), words(7),
  '<p>The last line of the note.</p>',
].join('')
const PICTURE = { name: 'orbit.jpg', type: 'image/jpeg', bytes: [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))] }
let id
const write = async () => {
  // The floating “New”, from the Home page: a blank page, its title ready to write.
  await c.go('home'); await wait(800)
  await h.locator('div[data-new-float] button[data-new]').click()
  await h.waitForFunction((ED) => !!document.querySelector(ED)?.editor, ED, { timeout: 20000 })
  await wait(800)
  await h.locator(`${ED} > :first-child`).click(); await wait(200)
  id = await h.evaluate((ED) => document.querySelector(ED).closest('[data-open]')?.getAttribute('data-open'), ED)
  await h.keyboard.type('Everything together', { delay: 15 }); await h.keyboard.press('Enter'); await wait(200)
  await h.keyboard.type('Status:: Reading', { delay: 15 }); await h.keyboard.press('Enter'); await wait(500)
  await paste(h, { 'text/html': BODY, 'text/plain': BODY.replace(/<[^>]+>/g, '\n') }); await wait(800)
  await paste(h, { files: [PICTURE] }); await wait(1500)
  await h.keyboard.press('Meta+ArrowDown'); await wait(200)
  await h.keyboard.press('Enter'); await h.keyboard.type('/Callout', { delay: 30 }); await wait(500)
  await h.keyboard.press('Enter'); await wait(300)
  await h.keyboard.type('A callout with a thought in it.', { delay: 10 }); await wait(800)
  const kinds = await h.evaluate((ED) => { const seen = new Set(); document.querySelector(ED).editor.state.doc.descendants((one) => void seen.add(one.type.name)); return [...seen] }, ED)
  const want = ['heading', 'bulletList', 'orderedList', 'taskList', 'codeBlock', 'table', 'blockquote', 'image', 'callout']
  check('the note was written with every kind of block (typed, pasted, “/”)', want.every((one) => kinds.includes(one)), `missing ${want.filter((one) => !kinds.includes(one)).join(', ') || 'none'}; has ${kinds.join(', ')}`)
}

const open = async () => {
  await c.send('article', id)
  await h.waitForFunction((ED) => document.querySelector(ED)?.editor?.state.doc.childCount > 10, ED, { timeout: 20000 })
  await wait(700)
}
const menus = () => h.locator('[role="menu"]').count()
const closeMenus = async () => { for (let i = 0; i < 4 && (await menus()); i++) { await h.keyboard.press('Escape'); await wait(150) } }
/** The note's “…” › Look, and a line in it (a path of labels for a line one step further in). */
const lookMenu = async (...names) => {
  let path = names
  await h.locator('[data-open] [data-note-head] button[aria-label="More"]').first().click(); await wait(350)
  await h.locator('[data-menu-line="Look"]').last().hover(); await wait(400)
  // A line one step further in, on keys as a power user goes: → into Look, its name typed to land on it, → to open
  // it, the next name typed, ↵. (Pointed at, the palette's lines closed Look under the pointer's path.)
  if (path.length > 1) {
    await h.keyboard.press('ArrowRight'); await wait(300)
    for (const [at, label] of path.entries()) {
      await h.keyboard.type(label.split(' ')[0].slice(0, 4), { delay: 40 }); await wait(250)
      await h.keyboard.press(at < path.length - 1 ? 'ArrowRight' : 'Enter'); await wait(350)
    }
    path = []
  }
  for (const [at, label] of path.entries()) {
    const line = h.locator(`[data-menu-line="${label}"]`).last()
    // Said by name when it is not there: the lines the open menus do hold.
    if (!(await line.count()) && shots) await h.screenshot({ path: `${shots}/together-menu-miss.png` })
    if (!(await line.count())) throw new Error(`no “${label}” in the menu: ${(await h.locator('[role="menu"] [data-menu-line]').evaluateAll((all) => all.map((one) => one.dataset.menuLine))).join(', ')}`)
    // A line that opens more beside it: pointed at, then → opens it, as on keys.
    if (at < path.length - 1) { await line.hover(); await wait(250); await h.keyboard.press('ArrowRight'); await wait(350) } else await line.click({ timeout: 5000 })
  }
  await wait(500)
  await closeMenus()
  await wait(300)
}
/** One row of Settings, found as a person finds it (its search), and back to the note. */
const setting = async (title, act) => {
  await c.go('settings')
  await h.locator('input[placeholder="Search…"]').fill(title); await wait(400)
  const row = h.locator(`[data-setting-title="${title}"]`).first()
  await row.scrollIntoViewIfNeeded()
  await act(row)
  await wait(400)
  await open()
}
const flipSwitch = (on) => async (row) => {
  const one = row.locator('[role="switch"]').first()
  if ((await one.getAttribute('aria-checked')) !== String(on)) await one.click()
}
const choose = (id) => async (row) => { await row.locator(`[data-choice="${id}"]`).click() }
const font = (label) => async (row) => {
  await row.locator('[aria-haspopup="menu"]').first().click(); await wait(400)
  await h.locator('[role="menuitemradio"]', { hasText: new RegExp(`^${label}$`) }).first().click(); await wait(300)
  await closeMenus()
}
const slide = (key, times) => async (row) => { const one = row.locator('[role="slider"]').first(); await one.focus(); for (let i = 0; i < times; i++) { await h.keyboard.press(key); await wait(120) } await h.keyboard.press('Tab') }
/** ⌘K, the action by its words, ↵. */
const command = async (words) => {
  await h.keyboard.press('Meta+k'); await wait(600)
  await h.keyboard.type(words, { delay: 15 }); await wait(600)
  await h.keyboard.press('Enter'); await wait(700)
}

/** Where everything stands, read from the boxes on the screen. */
const geometry = () => h.evaluate((ED) => {
  const ed = document.querySelector(ED)
  if (!ed) return { missing: true }
  const pane = ed.closest('[data-open]')
  const scroller = ed.closest('.haligtree-editor-content') ?? ed.parentElement
  const sb = scroller.getBoundingClientRect()
  const view = { l: Math.max(sb.left, 0), r: Math.min(sb.right, innerWidth), t: Math.max(sb.top, 0), b: Math.min(sb.bottom, innerHeight) }
  const shown = (el) => {
    let alpha = 1
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      const cs = getComputedStyle(at)
      if (cs.display === 'none' || cs.visibility === 'hidden') return false
      alpha *= Number(cs.opacity)
    }
    return alpha > 0.1
  }
  const boxOf = (r) => ({ l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) })
  // The words: every text in the note on the screen, outside what scrolls sideways on purpose (code, tables).
  const words = []
  const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
  for (let node; (node = walker.nextNode());) {
    if (!node.textContent.trim()) continue
    const el = node.parentElement
    if (!el || el.closest('pre, .tableWrapper, table, [contenteditable="false"], .ProseMirror-widget') || !shown(el)) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.bottom < view.t || r.top > view.b) continue
      // Only what shows: a line half scrolled out of the page is cut at the page's edge.
      words.push({ ...boxOf(r), t: Math.round(Math.max(r.top, view.t)), b: Math.round(Math.min(r.bottom, view.b)), text: node.textContent.trim().slice(0, 24) })
    }
  }
  // Everything the page draws beside the words.
  const ornaments = []
  // The quiet room is a sheet of the page's own colour over the whole window (main.css, [data-room]): what the page
  // keeps outside it (the details beside the page) is under that sheet, out of sight, and drawn over nothing.
  const room = document.querySelector('[data-room]')
  const behind = []
  const add = (kind, el) => {
    const r = el.getBoundingClientRect()
    if (r.width < 1 || r.height < 1 || r.bottom < view.t || r.top > view.b || !shown(el)) return
    if (room && !room.contains(el)) return void behind.push(kind)
    ornaments.push({ kind, ...boxOf(r), text: (el.textContent ?? '').trim().slice(0, 16) })
  }
  const kinds = {
    'line number': '.mf-lines > *',
    'margin note': '[data-margin-note] .mf-margin-text, .mf-margin-mark',
    'margin source': '[data-margin-source]',
    'form head': '[data-form-head]',
    'page number': '[data-page-number]',
    'fore-edge tab': '[data-fore-tab]',
    'ribbon': '[data-ribbon-mark]',
    'property strip': '[data-property-strip]',
    'contents rail': '.tiptap-toc',
    'dictionary entry': '[data-dictionary-entry]',
  }
  // Not here: the controls floating at the pane's foot on pills of their own (Vim's chip, the count, “Top”, “New”).
  // Words scroll under them as under the capture bar; the line being written on never may (caretClear).
  for (const [kind, sel] of Object.entries(kinds)) for (const el of pane.querySelectorAll(sel)) add(kind, el)
  for (const el of document.querySelectorAll('.tiptap-drag-handle')) if (pane.contains(el) || el.closest('body')) add('grip', el)
  // Overlaps: an ornament's box over a word's by more than 2 px each way. A box that holds the words (the form head
  // is a row above them; a strip is laid out in the flow) never holds them by design, so any overlap counts.
  const over = []
  for (const o of ornaments) for (const w of words) {
    const x = Math.min(o.r, w.r) - Math.max(o.l, w.l), y = Math.min(o.b, w.b) - Math.max(o.t, w.t)
    if (x > 2 && y > 2) { over.push(`${o.kind} "${o.text}" ${o.l}-${o.r}x${o.t}-${o.b} over "${w.text}" ${w.l}-${w.r}x${w.t}-${w.b}`); break }
  }
  // Cut off: words past the page's edge or the window's.
  const cut = words.filter((w) => w.r > view.r + 1 || w.l < view.l - 1).map((w) => `"${w.text}" ${w.l}-${w.r} (page ${Math.round(sb.left)}-${Math.round(sb.right)}, window ${innerWidth})`)
  // What says where you are: each box that scrolls the note with a bar of its own, and the rail.
  const bars = []
  for (let at = ed.parentElement; at && at !== document.documentElement; at = at.parentElement) {
    const cs = getComputedStyle(at)
    if (/(auto|scroll)/.test(cs.overflowY) && at.scrollHeight > at.clientHeight + 2 && cs.scrollbarWidth !== 'none') bars.push(`${at.tagName.toLowerCase()}.${[...at.classList].slice(0, 2).join('.')} ${Math.round(at.getBoundingClientRect().width)}w bar ${at.offsetWidth - at.clientWidth}px`)
  }
  // The form's “subject :” stands over the title it names.
  const label = pane.querySelector('[data-form-head] [data-form-label]')
  // The title: the note's first line of words (never a widget the page puts before it).
  const title = [...ed.children].find((one) => /^(P|H1|H2|H3)$/.test(one.tagName) && one.textContent.trim())
  // The title the form names, as drawn under its label: the nearest text of the title's words below “subject :”.
  const named = (() => {
    if (!label || !title) return null
    const under = label.getBoundingClientRect()
    const text = title.textContent.trim()
    let best = null
    const walk = document.createTreeWalker(pane, NodeFilter.SHOW_TEXT)
    for (let node; (node = walk.nextNode());) {
      if (node.textContent.trim() !== text || !shown(node.parentElement)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const r = range.getClientRects()[0]
      if (!r || r.top < under.bottom - 2) continue
      if (!best || r.top < best.top) best = { left: Math.round(r.left), top: Math.round(r.top), in: `${node.parentElement.tagName.toLowerCase()}.${[...node.parentElement.classList].slice(0, 2).join('.')}` }
    }
    return best
  })()
  const form = label && shown(label) && named ? { label: Math.round(label.getBoundingClientRect().left), title: named.left, in: named.in, top: named.top } : null
  // The rail lit down to where you read; “Lines” lists the headings and says nothing of where you are.
  const rail = [...pane.querySelectorAll('.tiptap-toc.mf-rail')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && shown(el) }).length
  // Vim's word, on its chip at the end of the note (the owner, 12 Dec: "the 'nornal chip' should float at the end of
  // the note"), stuck to the pane's foot while the words run on: in sight, and what it says. The quiet room shows the
  // words alone, chip and all put away (main.css [data-room]).
  const mode = (() => {
    if (room) return null
    const at = pane.querySelector('.tiptap-word-count [data-vim-status]')
    const chip = at?.closest('.tiptap-word-count')
    return at ? { text: at.textContent.trim(), shown: shown(chip) && Number(getComputedStyle(chip).opacity) > 0.9 } : null
  })()
  return { words: words.length, ornaments: ornaments.map((o) => o.kind).filter((k, i, all) => all.indexOf(k) === i), over, cut, bars, rail, form, mode, behind: [...new Set(behind)], label: !!label, page: { l: Math.round(sb.left), r: Math.round(sb.right) } }
}, ED)

/**
 * The line being written on and the word just typed (“zebra”), against the controls floating at the pane's foot on
 * pills of their own: Vim's chip and the count (word-count.tsx), “Top” (ui.tsx), “New” (home.tsx). Words scrolling by
 * may pass under those; the line under the caret never may (the editor keeps the caret clear of them).
 */
const caretClear = () => h.evaluate((ED) => {
  const ed = document.querySelector(ED)
  const sel = getSelection()
  if (!ed || !sel?.rangeCount || !ed.contains(sel.anchorNode)) return { line: null, hits: [], why: 'no caret in the note' }
  const shown = (el) => {
    let alpha = 1
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      const cs = getComputedStyle(at)
      if (cs.display === 'none' || cs.visibility === 'hidden') return false
      alpha *= Number(cs.opacity)
    }
    return alpha > 0.1
  }
  const boxOf = (r) => ({ l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) })
  const block = [...ed.children].find((one) => one.contains(sel.anchorNode))
  // The word just typed: the last “zebra” in the caret's block.
  const word = []
  const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  let last = null
  for (let node; (node = walk.nextNode());) if (node.textContent.includes('zebra')) last = node
  if (last) {
    const range = document.createRange()
    const at = last.textContent.lastIndexOf('zebra')
    range.setStart(last, at); range.setEnd(last, at + 5)
    word.push(...[...range.getClientRects()].filter((r) => r.width > 1).map(boxOf))
  }
  // The caret's line: every piece of the block's text on the caret's row (or the word's, the caret just after it).
  const caret = sel.getRangeAt(0).getClientRects()[0] ?? word.at(-1)
  if (!caret) return { line: null, hits: [], why: 'no caret box' }
  const mid = ('top' in caret ? (caret.top + caret.bottom) : (caret.t + caret.b)) / 2
  const all = document.createRange()
  all.selectNodeContents(block)
  const row = [...all.getClientRects()].filter((r) => r.width > 1 && r.top <= mid && r.bottom >= mid)
  const line = row.length ? { l: Math.round(Math.min(...row.map((r) => r.left))), r: Math.round(Math.max(...row.map((r) => r.right))), t: Math.round(Math.min(...row.map((r) => r.top))), b: Math.round(Math.max(...row.map((r) => r.bottom))) } : null
  const pane = ed.closest('[data-open]') ?? document
  const floats = [
    ...[...pane.querySelectorAll('.tiptap-word-count')].map((el) => ['Vim chip or count', el]),
    ...[...document.querySelectorAll('[data-back-to-top] button')].map((el) => ['Top', el]),
    ...[...document.querySelectorAll('div[data-new-float]:not(:root) > *')].map((el) => ['New', el]),
  ].filter(([, el]) => shown(el))
  const hits = []
  for (const [kind, el] of floats) {
    const f = boxOf(el.getBoundingClientRect())
    if (f.r - f.l < 1 || f.b - f.t < 1) continue
    for (const [what, box] of [['the caret line', line], ...word.map((w) => ['the word just typed', w])]) {
      if (!box) continue
      const x = Math.min(f.r, box.r) - Math.max(f.l, box.l), y = Math.min(f.b, box.b) - Math.max(f.t, box.t)
      if (x > 2 && y > 2) hits.push(`${kind} "${(el.textContent ?? '').trim().slice(0, 12)}" ${f.l}-${f.r}x${f.t}-${f.b} over ${what} ${box.l}-${box.r}x${box.t}-${box.b}`)
    }
  }
  return { line, word: word.length, floats: floats.map(([kind]) => kind), hits }
}, ED)

/** Scrolls the note so `text`'s block is in the middle, at once, and lets it hold still. */
const scrollTo = (text) => h.evaluate(async ([ED, text]) => {
  const ed = document.querySelector(ED)
  const block = [...ed.children].find((one) => one.textContent.includes(text)) ?? ed.lastElementChild
  block.scrollIntoView({ block: 'center', behavior: 'instant' })
  const scroller = ed.closest('.haligtree-editor-content')
  for (let last = NaN, still = 0, n = 0; scroller && still < 3 && n < 60; n++) {
    await new Promise((done) => requestAnimationFrame(done))
    still = scroller.scrollTop === last ? still + 1 : 0
    last = scroller.scrollTop
  }
}, [ED, text])

let errorsSeen = 0
let stepNo = 0
/** The same look after every step. */
const look = async (step) => {
  stepNo++
  const name = `${String(stepNo).padStart(2, '0')} ${step}`
  await wait(500)
  if (!(await h.locator(ED).count())) { check(`${name}: the note is open`, false); return }
  // The head, as the note opens: scrolled right to its top (title, form, properties, the first words).
  await h.evaluate(async (ED) => {
    const scroller = document.querySelector(ED).closest('.haligtree-editor-content')
    if (scroller) scroller.scrollTop = 0
    for (let n = 0; n < 3; n++) await new Promise((done) => requestAnimationFrame(done))
  }, ED)
  const head = await geometry()
  if (shots) await h.screenshot({ path: `${shots}/together-${name.replace(/[^a-z0-9]+/gi, '-')}-head.png` })
  // A little way down, with the pointer on a line, so the grip shows.
  await scrollTo('Paragraph 1 of')
  const line = h.locator(`${ED} > p`).nth(1)
  await line.hover().catch(() => {}); await wait(250)
  const top = await geometry()
  // Down at the end: the last block, a word typed there.
  await scrollTo('The last line')
  await wait(200)
  const before = await h.evaluate((ED) => JSON.stringify(document.querySelector(ED).editor.getJSON()), ED)
  const spot = await h.evaluate((ED) => {
    const last = [...document.querySelector(ED).children].filter((one) => one.textContent.includes('The last line')).at(-1)
    const range = document.createRange()
    range.selectNodeContents(last)
    const box = [...range.getClientRects()].at(-1)
    return box ? { x: box.right - 3, y: (box.top + box.bottom) / 2 } : null
  }, ED)
  let typed = { shown: false }, undone = false
  if (spot) {
    await h.mouse.click(spot.x, spot.y); await wait(200)
    const vim = await h.evaluate((ED) => document.querySelector(ED).getAttribute('data-vim-mode'), ED)
    if (vim && /normal/i.test(vim)) await h.keyboard.press('Shift+A')
    else await h.keyboard.press('End')
    await h.keyboard.type(' zebra', { delay: 20 }); await wait(300)
    // With Vim on, its word says Insert while the words go in, in sight on its chip at the end of the note.
    if (vim && !(await h.locator('[data-room]').count())) {
      await wait(300)
      const said = (await geometry()).mode
      check(`${name}: Vim's word says Insert, in sight on its chip, as the words go in`, said?.text === 'Insert' && said.shown, JSON.stringify(said))
    }
    const clear = await caretClear()
    check(`${name}: the line being written on and the word just typed stand clear of Vim's chip, the count, “Top” and “New”`, !!clear.line && clear.hits.length === 0, JSON.stringify(clear).slice(0, 400))
    typed = await h.evaluate((ED) => {
      const ed = document.querySelector(ED)
      const last = [...ed.children].filter((one) => one.textContent.includes('The last line')).at(-1)
      const box = last?.getBoundingClientRect()
      const page = ed.closest('.haligtree-editor-content')?.getBoundingClientRect()
      return { text: last?.textContent ?? '', shown: !!box && !!page && /zebra/.test(last.textContent) && box.top >= page.top - 2 && box.bottom <= page.bottom + 2 && box.right <= innerWidth }
    }, ED)
    if (shots) await h.screenshot({ path: `${shots}/together-${name.replace(/[^a-z0-9]+/gi, '-')}.png` })
    const vimNow = await h.evaluate((ED) => document.querySelector(ED).getAttribute('data-vim-mode'), ED)
    if (vimNow) { await h.keyboard.press('Escape'); await wait(100); await h.keyboard.press('u') } else await h.keyboard.press('Meta+z')
    await wait(400)
    const after = await h.evaluate((ED) => JSON.stringify(document.querySelector(ED).editor.getJSON()), ED)
    undone = after === before
  }
  const bottom = await geometry()
  const over = [...head.over, ...top.over, ...bottom.over]
  const cut = [...head.cut, ...top.cut, ...bottom.cut]
  check(`${name}: nothing drawn over the words`, top.words > 5 && over.length === 0, over.slice(0, 3).join(' | ') || `${top.words} word boxes; beside them ${top.ornaments.join(', ')}`)
  check(`${name}: the words stay inside the page and the window`, cut.length === 0, cut.slice(0, 3).join(' | '))
  const says = top.bars.length + (top.rail ? 1 : 0)
  check(`${name}: one thing says where you are (a bar or the rail)`, says <= 1, `bars ${JSON.stringify(top.bars)}, rail ${top.rail}`)
  if (head.label) check(`${name}: the form's “subject :” stands over the title it names`, !!head.form && Math.abs(head.form.label - head.form.title) <= 3, JSON.stringify(head.form))
  const behind = [...new Set([...head.behind, ...top.behind, ...bottom.behind])]
  if (behind.length) console.log(`NOTE  ${name}: under the quiet room's sheet, out of sight: ${behind.join(', ')}`)
  check(`${name}: a word typed at the end shows, and ⌘Z takes it back whole`, typed.shown && undone, `${JSON.stringify(typed).slice(0, 160)} undone ${undone}`)
  const fresh = c.errors.slice(errorsSeen)
  errorsSeen = c.errors.length
  check(`${name}: no errors`, fresh.length === 0, fresh.slice(0, 2).join(' | '))
  await h.mouse.move(5, 300)
}

try {
  await write()
  await open()
  await look('as it starts')

  // On, one at a time, each kept on.
  // Line numbers start on in a new book: put off and on again from ⌘K, as someone trying them would.
  if ((await v('settings')).lineNumbers !== false) { await command('Turn line numbers off'); await look('line numbers off') }
  await command('Turn line numbers on'); await look('line numbers on')
  await setting('Relative', flipSwitch(true)); await look('relative line numbers')
  await setting('Vim keys', flipSwitch(true)); await look('vim keys')
  await setting('Jump by line numbers', flipSwitch(true)); await look('jump by line numbers')
  await command('Turn typewriter scrolling on'); await look('typewriter scrolling')
  await setting('Dim all but the current line', flipSwitch(true)); await look('dim all but the current line')
  await lookMenu('Contents when pointed at'); await look('contents when pointed at')
  await lookMenu('Reading time left'); await look('reading time left off')
  await lookMenu('Links and mentions on full paper'); await look('links on full paper')
  await lookMenu('Subject and date'); await look('subject and date')
  await lookMenu('Margin'); await look('margin')
  await lookMenu('Book furniture'); await look('book furniture')
  await lookMenu('Pictures’ palette', 'Sepia'); await look('pictures in sepia')
  await lookMenu('Scrapbook look'); await look('scrapbook look')
  await h.locator('[data-open] [data-note-head] button[aria-label="More"]').first().click(); await wait(350)
  await h.locator('[data-page-width-pick="wide"]').click(); await wait(600); await closeMenus(); await look('this note wide')
  await lookMenu('Show details'); await look('details shown')
  await setting('Properties', choose('beside')); await look('properties beside')
  await setting('Paper', choose('grid')); await look('grid paper')
  await setting('Rule under the title', flipSwitch(true)); await look('rule under the title')
  await setting('Contents style', choose('lines')); await look('contents as lines')
  await setting('Text font', font('Monospace')); await look('monospace text')
  await setting('Heading font', font('Instrument Serif')); await look('instrument serif headings')
  await setting('Text size', slide('ArrowRight', 3)); await look('text bigger')
  await setting('Text and controls size', slide('ArrowRight', 2)); await look('everything bigger')
  await setting('Theme', (row) => row.locator('[data-theme-tile="dark"]').click()); await look('dark')
  await c.size(720, 900); await look('narrow window, everything on')
  await c.size(2000, 1000); await look('wide window, everything on')
  await c.size(1440, 900)
  await h.keyboard.press('Shift+Meta+Enter'); await wait(1200); await look('quiet room')
  await h.keyboard.press('Shift+Meta+Enter'); await wait(1200); await look('quiet room left')

  // A word, with every look still on: its dictionary entry.
  const word = await h.evaluate(async () => (await window.api.captures.list()).find((one) => one.kind === 'word')?.id ?? null)
  if (word) {
    await c.send('capture', word); await wait(1500)
    await lookMenu('Dictionary entry'); await wait(400)
    const entry = await h.evaluate((ED) => {
      const card = document.querySelector('[data-open] [data-dictionary-entry]')?.getBoundingClientRect()
      const ed = document.querySelector(ED)
      const first = ed && [...ed.children].find((one) => one.textContent.trim())?.getBoundingClientRect()
      return card && first ? { cardBottom: Math.round(card.bottom), wordsTop: Math.round(first.top) } : { card: !!card, ed: !!ed }
    }, ED)
    if (shots) await h.screenshot({ path: `${shots}/together-dictionary-entry.png` })
    check('a word as a dictionary entry, with every other look on: the entry stands above its words, not over them', entry.cardBottom !== undefined && entry.cardBottom <= entry.wordsTop + 2, JSON.stringify(entry))
    await lookMenu('Dictionary entry')
  } else check('the sandbox has a word to set as a dictionary entry', false)
  await open()

  // Off again, in another order.
  await setting('Theme', (row) => row.locator('[data-theme-tile="paper"]').click()); await look('light again')
  await lookMenu('Hide details'); await look('details put away')
  await lookMenu('Pictures’ palette', 'As taken'); await look('pictures as taken')
  await lookMenu('Margin'); await look('margin off')
  await command('Turn line numbers off'); await look('line numbers off')
  await setting('Text size', slide('ArrowLeft', 3)); await look('text back')
  await lookMenu('Book furniture'); await look('furniture off')
  await setting('Vim keys', flipSwitch(false)); await look('vim off')
  await lookMenu('Subject and date'); await look('subject and date off')
  await setting('Contents style', choose('rail')); await look('contents as the rail')
  await lookMenu('Contents always open'); await look('contents always open')
  await command('Turn line numbers on'); await look('line numbers on again, margin off')
  await lookMenu('Margin'); await look('margin on again, over line numbers')
  await lookMenu('Plain look'); await look('scrapbook off')
  await setting('Properties', choose('above')); await look('properties above')
  await setting('Text and controls size', slide('ArrowLeft', 2)); await look('everything back to its size')
  await setting('Paper', choose('plain')); await look('plain paper')
  await setting('Text font', font('System')); await look('system text')
  await command('Turn typewriter scrolling off'); await look('typewriter off')
  await setting('Dim all but the current line', flipSwitch(false)); await look('dim off')
  await lookMenu('Links and mentions in a band'); await look('links in a band')
  await lookMenu('Reading time left'); await look('reading time left on')
  await h.locator('[data-open] [data-note-head] button[aria-label="More"]').first().click(); await wait(350)
  await h.locator('[data-page-width-pick="narrow"]').click(); await wait(600); await closeMenus(); await look('this note narrow')
  await lookMenu('Margin'); await command('Turn line numbers off'); await look('all off')
  console.log(`NOTE  time: the walk took ${Math.round((Date.now() - started) / 1000)}s`)
} catch (error) {
  check('the walk ran to its end', false, `${error.message.split('\n')[0]} (after step ${stepNo})`)
}
await c.close()
done()
