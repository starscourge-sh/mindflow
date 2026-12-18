// Breaking it the way the owner meets it (the owner, 17 and 18 Dec: "break the system i mean break the system",
// "suspicious that that is all you found, considering that not long after i try to break the app, i find issues").
// The owner writes with Vim on, Relative line numbers, their own look, in their own ~1,000-note book; the attack runs
// used the sandbox with Vim off, so they never saw what the owner sees. What the owner still hit: "the app breaking as
// soon as i try to see other page versions", margin notes over words once columns are made, drags to make columns
// refused. Meant for their setup:
//   qa/run-one.sh <out> break-owner+owner QA_ONLY=owner-notes-1     (and plain, on the sandbox: break-owner QA_ONLY=...)
// Parts (QA_ONLY, one or more, comma separated; each its own launch, each well under 5 minutes):
//   owner-notes-1 .. owner-notes-5   40 of the book's own notes, picked across it: the longest, with pictures, with
//                 tables, with columns, with margin notes, with math, the newest and the oldest (taken in turn, so each
//                 part has some of each); 8 notes a part. Each is opened through ⌘K by its own title, as a person opens
//                 it, and: a picture of it at its top; scrolled top to bottom by the wheel (at most 25 steps), at every
//                 step no words over words, no margin note over words, no line number or mode pill over words, nothing
//                 scrolled sideways, no page error, the window running; its “…” › “Version history” opened and every
//                 version stepped through (at most 30) and back to the latest, then “Back to now”: the window running at
//                 every step, no error, each step saying it is an older version, the note as it was; closed (another
//                 note opened in its place) and opened again: unchanged. Nothing is typed into the owner's notes.
//   owner-vim-a, owner-vim-b   a fresh page in their book, Vim on: every block kind made (a line, a heading, a bullet,
//                 a nested bullet, a numbered item, a task, a quote, a callout, a toggle, a column, a table cell, code);
//                 then on each kind (a: line to task, b: quote to code), from Normal: dd, yy then p, yy then P, o, O, x,
//                 x then u then ⌃R then . , V then d, V then y then p, V then >, ciw, dw, A, I, gg, G, 5j and 5k. Each
//                 step checks the line it acted on became what the key promises (not only that nothing broke), the
//                 mode pill says the mode, no error, nothing drawn over words, and u puts the note back exactly.
//   owner-type    a fresh page, typed like a person at speed: three paragraphs, a list made with "- ", a quote made
//                 with "> " with a ⇧↵ line in it, a "/" command mid-sentence (a footnote), a margin note by ⌥⌘M, a
//                 column made by dragging a line beside another, a picture pasted; then ⌘Z all the way back to the
//                 empty page and ⇧⌘Z all the way forward to the whole note again.
// Set up only through the screen: pages made with Writing's “New page”, Vim turned on by its switch in Settings, words
// typed and pasted with a paste event (qa/pasteboard.mjs, never the Mac's clipboard), notes opened through ⌘K. The seams
// that stay: which owner notes to walk is read through the window's own read calls (read only, as editor-stress's
// sweep reads the book), and a note ⌘K does not list is opened by the main window's own "open this note" message, said
// in a NOTE line. A failure takes a picture into QA_SHOTS named for what failed; every owner note leaves one of its top.
// A part that runs out of its time says so in a FAIL line ("did not finish"): a run stopped by time is not a result.
import { readFileSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const ONLY = (process.env.QA_ONLY ?? 'owner-notes-1').split(',').map((one) => one.trim())
const SHOTS = process.env.QA_SHOTS ?? null
const OWNER = !!process.env.OWNER_SETUP
const { check, done } = checks()
const started = Date.now()
// Each part is its own launch under qa/solo.sh's 300 s: past this, a part stops and says it did not finish.
const BUDGET = Number(process.env.QA_BUDGET_MS) || 270_000
const late = () => Date.now() - started > BUDGET
const c = await sandbox({ width: 1440, height: 900 })
const { h } = c
h.setDefaultTimeout(6000)
const wait = (ms) => h.waitForTimeout(ms)
const frame = () => h.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
const slug = (words) => String(words).replace(/\W+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
const shot = async (name) => SHOTS && h.screenshot({ path: `${SHOTS}/break-owner-${slug(name)}.png` }).catch(() => {})
const type = (words, delay = 15) => h.keyboard.type(words, { delay })

// The open note's editor: the one in the open pane first, else any note editor on show (an Inbox note's page).
const ED = '[data-open] .tiptap:not(.is-line):not(.is-plain), .tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'

// --- reading the note, as a person sees it (ids the app makes for itself left out). Copied from qa/editor-stress.mjs.
const snap = () => h.evaluate((ED) => {
  const all = [...document.querySelectorAll(ED)].filter((one) => one.editor && one.checkVisibility())
  const ed = all.find((one) => one.closest('[data-open]')) ?? all[0]
  return ed ? JSON.stringify(ed.editor.state.doc.toJSON(), (key, value) => (key === 'blockId' || key === 'cutout' ? undefined : value)) : 'NO EDITOR'
}, ED).catch(() => 'NO EDITOR')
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
const stopped = () => h.evaluate(() => document.querySelector('[data-broken]')?.textContent?.slice(0, 200) ?? '').catch(() => 'the window is gone')
const newErrors = (from) => c.errors.slice(from).filter((one) => /PAGEERROR|tiptap error|editor view is not available/i.test(one))
const stillOpen = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], .tiptap-slash-menu, .tiptap-block-menu, [data-search-sheet]')]
  .filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 4 && one.getAttribute('data-state') !== 'closed')
  .map((one) => `${one.getAttribute('role') ?? one.className.toString().split(' ')[0]}:${one.textContent.trim().slice(0, 40)}`)).catch(() => [])
// Escape only while something is up: with Vim on, an Escape in Normal is not "close a menu" (the owner's setup).
const putAway = async () => { for (let i = 0; i < 4 && (await stillOpen()).length; i++) { await h.keyboard.press('Escape'); await wait(120) } }

/** Where the block holding `words` (or the first of `kind`) stands, brought into sight: its box and a place on its words. From editor-stress. */
const find = (spec) => h.evaluate(([ED, spec]) => {
  const all = [...document.querySelectorAll(ED)].filter((one) => one.editor && one.checkVisibility())
  const ed = all.find((one) => one.closest('[data-open]')) ?? all[0]
  if (!ed) return null
  const view = ed.editor.view
  let hit = null
  view.state.doc.descendants((node, pos) => {
    if (hit) return false
    if (spec.words && node.isText && node.text.includes(spec.words)) hit = { pos: pos + node.text.indexOf(spec.words), text: true }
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

/**
 * What is wrong on screen right now, in the window's own height: words drawn on other words, a margin note on words, a
 * line number or the mode pill on words, the note scrolled sideways. Read from what is on show only, so a note of a
 * thousand screens is read a screen at a time (editor-stress's wordsOverWords, marginOverWords and sideways, kept to
 * the window, and the marks beside the words added: "Normal" over "the water", 12 Dec; line 17 on line 16, 17 Dec).
 */
const onScreen = () => h.evaluate((ED) => {
  const all = [...document.querySelectorAll(ED)].filter((one) => one.editor && one.checkVisibility())
  const ed = all.find((one) => one.closest('[data-open]')) ?? all[0]
  if (!ed) return { over: ['no editor'], notes: [], marks: [], side: '' }
  const H = innerHeight
  const seen = (r) => r.bottom > 0 && r.top < H
  const hidden = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const st = getComputedStyle(e); if (st.clip === 'rect(0px, 0px, 0px, 0px)' || (st.overflow === 'hidden' && e.getBoundingClientRect().width <= 1)) return true } return false }
  const words = []
  const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n && words.length < 900; n = walker.nextNode()) {
    const el = n.parentElement
    if (!n.textContent.trim() || el.closest('.katex-mathml') || el.closest('[data-margin-note]') || el.closest('.mf-lines')) continue
    // Read as drawn: cut to every box that clips it (a link card's words held to two lines), as editor-stress does.
    let clip = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 }
    for (let e = el; e && e !== ed; e = e.parentElement) {
      if (getComputedStyle(e).overflow === 'visible') continue
      const b = e.getBoundingClientRect()
      clip = { left: Math.max(clip.left, b.left), top: Math.max(clip.top, b.top), right: Math.min(clip.right, b.right), bottom: Math.min(clip.bottom, b.bottom) }
    }
    const range = document.createRange(); range.selectNodeContents(n)
    const rects = [...range.getClientRects()].map((w) => { const r = { left: Math.max(w.left, clip.left), top: Math.max(w.top, clip.top), right: Math.min(w.right, clip.right), bottom: Math.min(w.bottom, clip.bottom) }; return { ...r, width: r.right - r.left, height: r.bottom - r.top } }).filter((r) => r.width > 2 && r.height > 4 && seen(r))
    if (!rects.length || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || hidden(el)) continue
    const formula = el.closest('.katex')
    for (const r of rects) words.push({ r, n, formula, words: n.textContent.trim().slice(0, 20) })
  }
  const meet = (a, b, share = 0.45) => { const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), hh = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 3 && hh > Math.min(a.height, b.height) * share }
  const over = []
  for (let i = 0; i < words.length && over.length < 4; i++) for (let j = i + 1; j < words.length && over.length < 4; j++) {
    if (words[i].n === words[j].n || (words[i].formula && words[i].formula === words[j].formula)) continue
    if (meet(words[i].r, words[j].r)) over.push(`“${words[i].words}” on “${words[j].words}”`)
  }
  const onWords = (els, name) => {
    const hits = []
    for (const el of els) {
      const m = el.getBoundingClientRect()
      if (!seen(m) || m.width < 2) continue
      for (const one of words) if (meet(m, one.r, 0.3)) { hits.push(`${name(el)} over “${one.words}”`); break }
      if (hits.length >= 3) break
    }
    return hits
  }
  const notes = onWords([...ed.querySelectorAll('[data-margin-note] .mf-margin-text')].filter((one) => one.checkVisibility({ opacityProperty: true })), (el) => `the margin note “${el.textContent.trim().slice(0, 16)}”`)
  const marks = onWords([...document.querySelectorAll('[data-open] .mf-lines .mf-line, [data-vim-status]')].filter((one) => one.checkVisibility({ opacityProperty: true }) && one.textContent.trim()), (el) => (el.hasAttribute('data-vim-status') ? `the mode pill “${el.textContent.trim()}”` : `line number ${el.textContent.trim()}`))
  const pane = ed.closest('[data-open]')
  const side = pane && pane.scrollWidth > pane.clientWidth + 2 ? `the note's pane scrolls sideways (${pane.scrollWidth} > ${pane.clientWidth})` : ''
  return { over, notes, marks, side }
}, ED).catch((error) => ({ over: [`could not read the page: ${error.message.split('\n')[0]}`], notes: [], marks: [], side: '' }))
const wrongOnScreen = (seen) => [
  seen.over.length && `words over words: ${seen.over.join('; ')}`,
  seen.notes.length && `a margin note over words: ${seen.notes.join('; ')}`,
  seen.marks.length && `a mark over words: ${seen.marks.join('; ')}`,
  seen.side,
].filter(Boolean)

// --- getting about, as a person does
/** ⌘K, the title typed, its row clicked. Returns 'listed', or 'sent' when ⌘K did not list it and the open message was used. */
async function openByName(note) {
  await putAway()
  await h.keyboard.press('Meta+k'); await wait(450)
  const ready = await h.evaluate(() => { const sheet = document.querySelector('div[aria-label="Search"]'); return !!sheet && sheet.checkVisibility() && !!document.activeElement && sheet.contains(document.activeElement) && document.activeElement.matches('input, textarea') }).catch(() => false)
  // Never typed unless ⌘K's own field has the keys: with Vim on, the title's letters typed into a note are commands.
  // A note just opened from ⌘K keeps the keys, its caret where the app put it (often on a link at its start): ⌘K there
  // is search again, never that link's box, which the person never pointed at (link-tidy.ts `chosen`).
  if (!ready) {
    const instead = await h.evaluate(() => { const box = document.querySelector('[data-link-editor]'); return box?.checkVisibility() ? `a link's box opened instead (“${box.querySelector('input')?.value.slice(0, 50) ?? ''}”)` : `the keys are in ${document.activeElement?.tagName.toLowerCase() ?? 'nothing'}${document.activeElement?.closest('.ProseMirror') ? ', the note' : ''}` }).catch(() => '')
    throw new Error(`⌘K did not open its search with the keys in its field: ${instead}`)
  }
  await type(note.title.replace(/\s+/g, ' ').slice(0, 48), 8); await wait(900)
  const row = h.locator(`div[aria-label="Search"] [data-drag-open$=":${note.id}"]`).first()
  let how = 'listed'
  if (await row.count()) await row.click()
  else {
    how = 'sent'
    await h.keyboard.press('Escape'); await wait(250)
    await c.send(note.type === 'capture' ? 'capture' : 'article', note.id)
  }
  const came = await h.waitForFunction(([ED, id]) => [...document.querySelectorAll(ED)].some((one) => one.editor && one.checkVisibility() && (one.closest('[data-open]')?.getAttribute('data-open') ?? id) === id), [ED, note.id], { timeout: 8000 }).then(() => true, () => false)
  if (!came) throw new Error(`“${note.title.slice(0, 40)}” did not open (${how === 'listed' ? 'clicked in ⌘K' : 'not listed by ⌘K'})`)
  await wait(500)
  return how
}

/** The note's scroller (the nearest box round the note that scrolls), and where on screen to turn the wheel. */
const scroller = () => h.evaluate((ED) => {
  const all = [...document.querySelectorAll(ED)].filter((one) => one.editor && one.checkVisibility())
  const ed = all.find((one) => one.closest('[data-open]')) ?? all[0]
  if (!ed) return null
  let el = ed.parentElement
  while (el && el !== document.body) { const st = getComputedStyle(el); if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 4) break; el = el.parentElement }
  if (!el || el === document.body) el = document.scrollingElement
  const r = ed.getBoundingClientRect()
  return { top: Math.round(el.scrollTop), height: el.scrollHeight, client: el.clientHeight, x: Math.min(innerWidth - 40, Math.max(40, r.left + Math.min(r.width / 2, 200))), y: Math.min(innerHeight - 60, Math.max(120, innerHeight / 2)) }
}, ED).catch(() => null)
/** The wheel turned, then waited on until the page stands still (a scroll glides). */
const wheel = async (dy) => {
  const at = await scroller()
  if (!at) return null
  await h.mouse.move(at.x, at.y); await h.mouse.wheel(0, dy)
  let last = -1
  for (let i = 0; i < 12; i++) { await wait(70); const now = (await scroller())?.top ?? -1; if (now === last) break; last = now }
  return scroller()
}

// --- Vim, as the page says it
/** The note's lines in order (a code block's own lines each a line), which one has the caret, the mode, and the pill. */
const state = () => h.evaluate((ED) => {
  const all = [...document.querySelectorAll(ED)].filter((one) => one.editor && one.checkVisibility())
  const ed = all.find((one) => one.closest('[data-open]')) ?? all[0]
  if (!ed) return null
  const { state } = ed.editor
  const head = state.selection.head
  const lines = []
  let caret = -1
  state.doc.descendants((node, pos) => {
    if (!node.isTextblock) return true
    const $p = state.doc.resolve(pos + 1)
    const chain = []
    for (let d = 1; d <= $p.depth; d++) chain.push($p.node(d).type.name)
    if (node.type.spec.code) {
      let at = pos + 1
      for (const text of node.textContent.split('\n')) { if (head >= at && head <= at + text.length) caret = lines.length; lines.push({ text, chain }); at += text.length + 1 }
    } else { if (head >= pos + 1 && head <= pos + 1 + node.content.size) caret = lines.length; lines.push({ text: node.textContent, chain }) }
    return false
  })
  const pill = [...document.querySelectorAll('[data-vim-status]')].find((one) => one.checkVisibility({ opacityProperty: true }))?.textContent.trim() ?? ''
  const offset = caret >= 0 ? head - state.selection.$head.start() : -1
  return { lines, caret, offset, mode: ed.getAttribute('data-vim-mode') ?? '', pill }
}, ED)
/** The mode of whatever editor has the keys (a title, a footnote, the note). */
const focusedMode = () => h.evaluate(() => document.activeElement?.closest?.('[data-vim-mode]')?.getAttribute('data-vim-mode') ?? '').catch(() => '')
/** Ready to type words: in Normal, `i` first. With Vim off, nothing. */
const ensureInsert = async () => { if ((await focusedMode()) === 'normal') { await h.keyboard.type('i'); await wait(80) } }
/** Back to Normal: Escape only while in Insert or Visual (an Escape in Normal is the page's, not Vim's). */
const toNormal = async () => { const m = await focusedMode(); if (m && m !== 'normal') { await h.keyboard.press('Escape'); await wait(120) } }
/** A new line straight after the line holding `words`, ready to type: clicked on, `A` (or End), Return. */
async function afterLine(words) {
  const at = await find({ words })
  if (!at) throw new Error(`no “${words}” in the note`)
  await frame(); await h.mouse.click(at.x + 4, at.y); await wait(120)
  if ((await focusedMode()) === 'normal') await h.keyboard.type('A'); else await h.keyboard.press('End')
  await wait(60); await h.keyboard.press('Enter'); await wait(120)
}
const slash = async (name) => { await type(`/${name}`); await wait(350); await h.keyboard.press('Enter'); await wait(350) }

/** A fresh page, made with Writing's “New page”, its title typed; the keys left in its body. Returns its id. */
async function freshPage(title) {
  await putAway()
  const nav = h.locator('nav, aside').getByText('Writing', { exact: true }).first()
  if (await nav.isVisible().catch(() => false)) { await nav.click(); await wait(600) }
  else { console.log('NOTE  no “Writing” in the sidebar of this look: Writing opened by the main window\'s own message'); await c.go('articles') }
  await h.locator('[data-new-writing="article"]').first().click(); await wait(900)
  const id = await h.evaluate(() => [...document.querySelectorAll('[data-open]')].find((one) => one.checkVisibility() && one.querySelector('.tiptap'))?.getAttribute('data-open') ?? null)
  if (!id) throw new Error('“New page” opened no page')
  // The title takes the keys first on a new page; with Vim on a line may rest in Normal, so `i` before the words.
  const inTitle = await h.evaluate((ED) => { const a = document.activeElement; return !!a && a !== document.body && !a.closest(ED.split(',')[0].trim()) && !!a.closest('[data-open]') }, ED)
  if (inTitle) { await ensureInsert(); await type(title); await h.keyboard.press('Enter'); await wait(300) }
  // Into the body, on its first line, as a click puts a person there.
  const body = await h.evaluate((ED) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility() && one.closest('[data-open]')); if (!ed) return null; const r = ed.editor.view.coordsAtPos(1); return { x: r.left + 4, y: (r.top + r.bottom) / 2, has: ed.contains(document.activeElement) } }, ED)
  if (!body) throw new Error('the new page has no body to write in')
  if (!body.has) { await h.mouse.click(body.x, body.y); await wait(150) }
  return id
}

/** Vim keys on, by its switch in Settings, as a person turns it on (left as it is when already on: the owner's). */
async function vimOn() {
  await putAway()
  await h.keyboard.press('Meta+k'); await wait(450); await type('Settings', 10); await wait(500); await h.keyboard.press('Enter'); await wait(1100)
  const field = h.locator('[data-page] input[placeholder^="Search"], input[placeholder="Search..."], input[placeholder="Search…"]').last()
  await field.click(); await h.keyboard.press('Meta+a'); await type('Vim keys', 10); await wait(450)
  const vim = h.locator('[data-setting-title="Vim keys"] [role="switch"]').first()
  await vim.scrollIntoViewIfNeeded()
  const was = await vim.getAttribute('aria-checked')
  if (was !== 'true') await vim.click()
  await wait(250)
  return { was, now: await vim.getAttribute('aria-checked') }
}

// ======================= owner-notes: the owner's own notes, read, scrolled, looked back through, reopened
const NOTES_PARTS = ONLY.filter((one) => /^owner-notes-\d$/.test(one))
const PER_PART = 8
/** 40 notes picked across the book, the kinds taken in turn so every part has some of each. */
async function pickNotes() {
  const all = await h.evaluate(async () => {
    const out = []
    const arts = (await window.api.haligtree('items', 'article').catch(() => [])) ?? []
    for (let i = 0; i < arts.length; i += 40) {
      const got = await Promise.all(arts.slice(i, i + 40).map((one) => window.api.haligtree('item', one.id).catch(() => null)))
      got.forEach((it, k) => { const one = arts[i + k]; const body = it ? (typeof it.body === 'string' ? it.body : JSON.stringify(it.body ?? '')) : ''; out.push({ type: 'article', id: one.id, title: String(one.title ?? '').trim(), at: one.createdAt ?? '', archived: !!one.archivedAt, body }) })
    }
    const caps = ((await window.api.captures.list().catch(() => [])) ?? []).filter((one) => !one.status || one.status === 'open')
    for (let i = 0; i < caps.length; i += 40) {
      const got = await Promise.all(caps.slice(i, i + 40).map((one) => window.api.captures.getRaw(one.id).catch(() => null)))
      got.forEach((raw, k) => { const one = caps[i + k]; out.push({ type: 'capture', id: one.id, title: String(one.label ?? one.title ?? '').trim(), at: one.capturedAt ?? '', body: String(raw?.body ?? '') }) })
    }
    return out.map(({ body, ...one }) => ({
      ...one, size: body.length,
      picture: /"type":"image"|!\[[^\]]*\]\(/.test(body), table: /"type":"table"|\n\|[^\n]*\|[ \t]*\n\|[ \t:]*-/.test(body),
      columns: /"type":"(columns|textColumns)"/.test(body), margin: /"margin":"[^"]/.test(body), math: /"type":"(inlineMath|blockMath|math[A-Za-z]*)"|\$\$/.test(body),
    }))
  })
  const named = all.filter((one) => one.title.length >= 3 && one.title !== 'New note')
  const titles = new Map(); for (const one of all) titles.set(one.title, (titles.get(one.title) ?? 0) + 1)
  const by = (key, order) => named.filter((one) => key(one)).sort(order)
  const big = (a, b) => b.size - a.size || a.id.localeCompare(b.id)
  const queues = [
    ['longest', by(() => true, big)], ['with pictures', by((one) => one.picture, big)], ['with tables', by((one) => one.table, big)],
    ['with columns', by((one) => one.columns, big)], ['with margin notes', by((one) => one.margin, big)], ['with math', by((one) => one.math, big)],
    ['newest', by(() => true, (a, b) => String(b.at).localeCompare(String(a.at)) || a.id.localeCompare(b.id))], ['oldest', by(() => true, (a, b) => String(a.at).localeCompare(String(b.at)) || a.id.localeCompare(b.id))],
  ]
  const picked = [], ids = new Set()
  for (let round = 0; picked.length < 40 && round < 400; round++) {
    let took = false
    for (const [why, list] of queues) {
      if (picked.length >= 40) break
      const one = list.find((n) => !ids.has(n.id))
      if (!one) continue
      ids.add(one.id); picked.push({ ...one, why, unique: titles.get(one.title) === 1 && !one.archived }); took = true
    }
    if (!took) break
  }
  return { picked, total: all.length, kinds: Object.fromEntries(queues.map(([why, list]) => [why, list.length])) }
}

/** The scroll from top to bottom, read at every step. Returns the problems, each with its step. */
async function scrollThrough(label) {
  const problems = []
  await wheel(-1e7)
  const first = await scroller()
  if (!first) return ['no editor to scroll']
  const steps = Math.min(25, Math.max(1, Math.ceil((first.height - first.client) / Math.max(200, first.client * 0.85))))
  const dy = Math.max(200, Math.ceil((first.height - first.client) / steps))
  let at = first, still = 0
  for (let i = 0; i <= 25; i++) {
    const errorsAt = c.errors.length
    const wrong = wrongOnScreen(await onScreen())
    const broke = await stopped()
    if (broke) wrong.push(`the window stopped: ${broke}`)
    const errors = newErrors(errorsAt)
    if (errors.length) wrong.push(`errors: ${errors.slice(0, 2).join(' / ').slice(0, 240)}`)
    if (wrong.length) { problems.push(`at step ${i} (${at.top} of ${at.height - at.client} px down): ${wrong.join('; ')}`); if (problems.length <= 2) await shot(`${label}-scroll-${i}`) }
    if (broke || at.top + at.client >= at.height - 2) break
    const next = await wheel(dy)
    if (!next) { problems.push(`the editor went away at step ${i + 1}`); break }
    still = next.top === at.top ? still + 1 : 0
    if (still >= 2) {
      // What the wheel was turned over, and whether it scrolls itself: the cause, not only the place.
      const under = await h.evaluate(({ x, y }) => {
        const el = document.elementFromPoint(x, y)
        let box = el
        while (box && box !== document.body && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 1)) box = box.parentElement
        const name = (one) => one ? `${one.tagName.toLowerCase()}${one.className && typeof one.className === 'string' ? '.' + one.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}` : 'nothing'
        return `over ${name(el)}, its scroller ${name(box)} at ${box ? Math.round(box.scrollTop) : '?'} of ${box ? box.scrollHeight - box.clientHeight : '?'}`
      }, { x: next.x, y: next.y }).catch(() => '')
      problems.push(`the wheel stopped moving the note at ${next.top} of ${next.height - next.client} px (${under})`); await shot(`${label}-wheel-stopped`); break
    }
    at = next
  }
  return problems
}

/** “…” › “Version history”: every version stepped through, back to the latest, “Back to now”. Returns { problems, seen }. */
async function versions(label) {
  const problems = []
  const errorsAt = c.errors.length
  const before = await snap()
  let seen = 0
  await putAway()
  const more = h.locator('[data-open] [data-note-head] [aria-label="More"]').last()
  if (await more.isVisible().catch(() => false)) {
    await more.click(); await wait(300)
    const row = h.locator('[role="menu"][data-state="open"] [data-menu-line="Version history"]').last()
    if (!(await row.isVisible().catch(() => false))) { await putAway(); return { problems: ['its “…” has no “Version history”'], seen } }
    await row.click(); await wait(700)
  } else {
    // A note with no “…” in its head: ⌘K's own “Version history”, which opens the open note's.
    await h.keyboard.press('Meta+k'); await wait(450); await type('Version history', 10); await wait(700); await h.keyboard.press('Enter'); await wait(800)
  }
  const slider = h.locator('[role="slider"][aria-label="Version"]').first()
  if (!(await slider.isVisible().catch(() => false))) {
    const notice = await h.locator('[data-toast]').first().innerText().catch(() => '')
    if (/No earlier versions/i.test(notice)) { console.log(`NOTE  ${label}: no earlier version kept, said so`); return { problems, seen } }
    return { problems: [`no versions slider and no word why (notice: “${notice.slice(0, 60)}”)`], seen }
  }
  const value = async () => Number(await slider.getAttribute('aria-valuenow').catch(() => 'NaN'))
  const said = () => h.locator('[data-version-said]').first().innerText().catch(() => '')
  const top = Number(await slider.getAttribute('aria-valuemax').catch(() => '0'))
  const disabled = await slider.evaluate((el) => el.hasAttribute('data-disabled') || el.getAttribute('aria-disabled') === 'true' || !!el.closest('[data-disabled]')).catch(() => false)
  if (disabled) console.log(`NOTE  ${label}: one version kept, the slider stands still`)
  else {
    await slider.focus()
    const count = Math.min(30, top)
    if (top > 30) console.log(`NOTE  ${label}: ${top + 1} versions, the newest 31 stepped through`)
    for (let i = 1; i <= count; i++) {
      await h.keyboard.press('ArrowLeft'); await wait(320)
      const broke = await stopped()
      if (broke) { problems.push(`the window stopped at version step ${i}: ${broke}`); await shot(`${label}-version-${i}`); break }
      const words = await said(), now = await value()
      if (!/older version/i.test(words) || now !== top - i) problems.push(`step ${i}: the slider at ${now} (wanted ${top - i}) says “${words.slice(0, 50)}”`)
      const wrong = wrongOnScreen(await onScreen()).filter((one) => !one.includes('no editor'))
      if (wrong.length) problems.push(`step ${i}: ${wrong.join('; ')}`)
      if (problems.length && problems.length <= 2) await shot(`${label}-version-${i}`)
      seen = i
      if (problems.length > 4) break
    }
    for (let i = 0; i < count && (await value()) < top; i++) { await h.keyboard.press('ArrowRight'); await wait(120) }
    await wait(300)
    if (!/latest version/i.test(await said())) problems.push(`back at the newest, the slider says “${(await said()).slice(0, 50)}”`)
  }
  await h.getByRole('button', { name: 'Back to now' }).first().click().catch((error) => problems.push(`no “Back to now”: ${error.message.split('\n')[0]}`))
  await wait(700)
  const errors = newErrors(errorsAt)
  if (errors.length) problems.push(`errors: ${errors.slice(0, 2).join(' / ').slice(0, 300)}`)
  const broke = await stopped()
  if (broke) problems.push(`the window stopped: ${broke}`)
  const left = diff(before, await snap())
  if (left) problems.push(`back to now, the note is not as it was: ${left}`)
  return { problems, seen }
}

if (NOTES_PARTS.length) {
  try {
    const { picked, total, kinds } = await pickNotes()
    console.log(`NOTE  ${total} notes in the book; picked ${picked.length}; of each kind there are ${JSON.stringify(kinds)}`)
    picked.forEach((one, i) => console.log(`PICK  ${String(i + 1).padStart(2, '0')} ${one.why}: “${one.title.slice(0, 50)}” (${one.type} ${one.id.slice(0, 10)}, ${one.size} chars${one.picture ? ', pictures' : ''}${one.table ? ', tables' : ''}${one.columns ? ', columns' : ''}${one.margin ? ', margin notes' : ''}${one.math ? ', math' : ''})`))
    check(`picked notes to walk from across the book (${picked.length} of ${total})`, picked.length > 0, JSON.stringify(kinds))
    for (const part of NOTES_PARTS) {
      const n = Number(part.split('-').at(-1))
      const mine = picked.slice((n - 1) * PER_PART, n * PER_PART)
      if (!mine.length) { console.log(`NOTE  ${part}: no notes left to walk (the book gave ${picked.length})`); continue }
      let walked = 0
      for (const [k, note] of mine.entries()) {
        if (late()) break
        const nn = String((n - 1) * PER_PART + k + 1).padStart(2, '0')
        const name = `${nn} “${note.title.slice(0, 40)}” (${note.why})`
        const label = `note-${nn}-${slug(note.title).slice(0, 30)}`
        // Opened through ⌘K by its own title.
        let first = null
        try {
          const how = await openByName(note)
          if (how === 'sent') {
            if (note.unique && note.title.length >= 8) check(`${name}: ⌘K lists it when its own title is typed`, false, 'not in the list; opened by the open message instead')
            else console.log(`NOTE  ${name}: ⌘K did not list it by its title (a title others share); opened by the open message`)
          }
          await wheel(-1e7)
          await shot(`${label}-top`)
          first = await snap()
        } catch (error) {
          await shot(`${label}-not-opened`)
          check(`${name}: opens`, false, error.message.split('\n')[0])
          continue
        }
        // Scrolled top to bottom.
        const scrolled = await scrollThrough(label)
        check(`${name}: scrolled top to bottom: no words over words, no margin note or mark over words, nothing sideways, no error, the window running`, !scrolled.length, scrolled.slice(0, 4).join(' || '))
        if (late()) break
        // Every version and back.
        let v = { problems: [], seen: 0 }
        try { v = await versions(label) } catch (error) { v.problems.push(`could not do it: ${error.message.split('\n')[0]}`) }
        await putAway()
        if (v.problems.length) await shot(`${label}-versions`)
        check(`${name}: “Version history”, every version stepped through (${v.seen}) and back to now: the window running, no error, each says it is older, the note as it was`, !v.problems.length, v.problems.slice(0, 4).join(' || '))
        if (late()) break
        // Closed (another note opened in its place) and opened again.
        const away = mine[k + 1] ?? mine[k - 1] ?? picked.find((one) => one.id !== note.id)
        const reopened = []
        try {
          if (away) await openByName(away)
          await openByName(note)
          const left = diff(first, await snap())
          if (left) reopened.push(left)
        } catch (error) { reopened.push(`could not do it: ${error.message.split('\n')[0]}`) }
        const broke = await stopped()
        if (broke) reopened.push(`the window stopped: ${broke}`)
        if (reopened.length) await shot(`${label}-reopened`)
        check(`${name}: closed and opened again, unchanged`, !reopened.length, reopened.join(' || '))
        walked++
      }
      if (walked < mine.length) check(`${part}: did not finish: ${walked} of ${mine.length} notes walked in ${Math.round(BUDGET / 1000)} s`, false, 'a run stopped by time is not a result; run the part alone or with QA_BUDGET_MS and SOLO_MAX raised')
    }
  } catch (error) {
    check('owner-notes ran to the end', false, error.message.split('\n').slice(0, 3).join(' | '))
    await shot('owner-notes-stopped')
  }
}

// ======================= owner-vim: every Vim key on every kind of block, each checked for what it promises
const VIM_PARTS = ONLY.filter((one) => one === 'owner-vim-a' || one === 'owner-vim-b')
// The words of each kind's line. No "jk" anywhere: typed in Insert, j then k leaves it.
const KINDS = {
  line: { words: 'Line bravo words here' },
  heading: { words: 'Heading alpha words' },
  bullet: { words: 'Bullet echo words', nests: true },
  'nested bullet': { words: 'Nested delta words' },
  'numbered item': { words: 'Numbered golf words', nests: true },
  task: { words: 'Task india words', nests: true },
  quote: { words: 'Quote lima words' },
  callout: { words: 'Callout sierra words' },
  toggle: { words: 'Toggle victor words' },
  column: { words: 'Column tango words' },
  'table cell': { words: 'Cell mike words' },
  code: { words: 'code_one(1)', code: true },
}
const PART_KINDS = { 'owner-vim-a': ['line', 'heading', 'bullet', 'nested bullet', 'numbered item', 'task'], 'owner-vim-b': ['quote', 'callout', 'toggle', 'column', 'table cell', 'code'] }
const MD = [
  '## Heading alpha words', '', 'Line bravo words here', '',
  '- Bullet charlie words', '  - Nested delta words', '- Bullet echo words', '',
  '1. Numbered foxtrot words', '2. Numbered golf words', '',
  '- [ ] Task hotel words', '- [ ] Task india words', '',
  '> Quote lima words', '',
  '| Cell mike words | Cell november |', '|---|---|', '| Cell oscar | Cell papa |', '',
  '```', 'code_one(1)', 'code_two(2)', '```', '',
  'Last romeo words',
].join('\n')

/** The page for the Vim walk: Markdown pasted for the plain kinds, "/" for the rest, every kind checked as made. */
async function buildVimNote() {
  await freshPage('Vim walk')
  await ensureInsert()
  await paste(h, { 'text/plain': MD }); await wait(900)
  const made = async (words, chainHas) => { const at = await find({ words }); return !!at && at.chain.includes(chainHas) }
  // What the paste did not make, made by hand (each kind as a person adds it).
  if (!(await made('Task india words', 'taskItem'))) {
    for (const words of ['Task hotel words', 'Task india words']) { const at = await find({ words }); if (at) { await h.mouse.click(at.x, at.y); await toNormal(); await h.keyboard.type('dd'); await wait(150) } }
    await afterLine('Last romeo words'); await type('[] Task hotel words'); await h.keyboard.press('Enter'); await type('Task india words'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  }
  if (((await find({ words: 'Nested delta words' }))?.chain.filter((one) => one === 'listItem').length ?? 0) < 2) console.log('NOTE  the paste did not nest “Nested delta words”')
  if (!(await made('Cell mike words', 'table'))) { await afterLine('Last romeo words'); await slash('Table'); await type('Cell mike words'); await h.keyboard.press('Tab'); await type('Cell november') }
  if (!(await made('code_one(1)', 'codeBlock'))) { await afterLine('Last romeo words'); await slash('Code'); await type('code_one(1)'); await h.keyboard.press('Enter'); await type('code_two(2)') }
  // A callout, a toggle and two columns, each from a new line under the line (a top-level line, so none lands in another).
  await toNormal(); await afterLine('Line bravo words here'); await ensureInsert(); await slash('Callout'); await type('Callout sierra words')
  await toNormal(); await afterLine('Line bravo words here'); await ensureInsert(); await slash('Toggle'); await type('Toggle victor words'); await h.keyboard.press('Enter'); await type('Inside whiskey words')
  await toNormal(); await afterLine('Line bravo words here'); await ensureInsert(); await slash('Columns'); await type('Column tango words'); await wait(200)
  const right = h.locator('[data-open] .mf-columns-row > .mf-column').nth(1)
  if (await right.count()) { await right.click(); await wait(150); await ensureInsert(); await type('Column uniform words') }
  await toNormal(); await putAway()
  const chains = {}
  for (const [kind, { words }] of Object.entries(KINDS)) chains[kind] = (await find({ words }))?.chain ?? null
  const WANT = { line: 'paragraph', heading: 'heading', bullet: 'bulletList', 'nested bullet': 'bulletList', 'numbered item': 'orderedList', task: 'taskList', quote: 'blockquote', callout: 'callout', toggle: 'details', column: 'column', 'table cell': 'table', code: 'codeBlock' }
  const missing = Object.entries(WANT).filter(([kind, want]) => !chains[kind]?.includes(want)).map(([kind]) => `${kind} (${JSON.stringify(chains[kind])})`)
  check('vim: the page holds every kind of block, made by paste and "/"', !missing.length, `not made: ${missing.join(', ')}`)
  if (missing.length) await shot('vim-built-missing')
  await shot('vim-built')
  return chains
}

/** The caret on the first letter of `words`, in Normal: clicked on, then `0`. */
async function caretOn(words) {
  await putAway()
  const at = await find({ words })
  if (!at) throw new Error(`no “${words}” in the note`)
  await frame(); await h.mouse.click(at.x, at.y); await wait(120)
  await toNormal()
  await h.keyboard.type('0'); await wait(80)
  const now = await state()
  const line = now?.lines[now.caret]
  if (!line || !line.text.includes(words)) throw new Error(`the caret is on “${line?.text?.slice(0, 30) ?? 'nothing'}”, not “${words}”`)
  if (now.mode !== 'normal') throw new Error(`clicked on, the note is in ${now.mode || 'no mode'}, not Normal`)
  return now
}
const textsOf = (st) => st.lines.map((one) => one.text)
const full = (arr) => arr.filter((one) => one !== '')
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const depth = (chain) => chain.filter((one) => one === 'listItem' || one === 'taskItem').length
const kindOf = (chain) => chain.at(-1)
/** The note's lines after, against what the key promised: `want` the lines' words; '' when right, else what differs. */
const against = (got, want) => {
  if (same(got, want)) return ''
  const g = full(got), w = full(want)
  if (same(g, w)) return ''
  const i = w.findIndex((one, k) => one !== g[k])
  return `line ${i}: wanted “${String(w[i] ?? '(none)').slice(0, 40)}”, got “${String(g[i] ?? '(none)').slice(0, 40)}” (${g.length} lines, wanted ${w.length})`
}

/**
 * One Vim step on one kind: the caret put on the kind's line in Normal, `run` pressed, `expect(before, after, i)` says
 * what is wrong with the line it acted on ('' when right), then the pill and mode back in Normal, nothing on words,
 * no error, and `undos` presses of u put the note back exactly.
 */
async function vimStep(kind, label, run, expect, { undos = 1 } = {}) {
  const { words } = KINDS[kind]
  const errorsAt = c.errors.length
  const problems = []
  try {
    const before = await caretOn(words)
    const was = await snap()
    const i = before.caret
    const mid = await run(before, i) // the problems seen half way (a pill, a mode)
    if (mid?.length) problems.push(...mid)
    await wait(180)
    const after = await state()
    const wrong = expect(before, after, i)
    if (wrong) problems.push(wrong)
    if (after.mode !== 'normal' || after.pill) problems.push(`after it the note is in “${after.mode}”, the pill says “${after.pill}”: not back in Normal`)
    problems.push(...wrongOnScreen(await onScreen()))
    if (undos) {
      for (let k = 0; k < undos; k++) { await h.keyboard.type('u'); await wait(140) }
      let left = diff(was, await snap())
      if (left) {
        let more = 0
        while (left && more < 3) { await h.keyboard.type('u'); await wait(140); more++; left = diff(was, await snap()) }
        problems.push(left ? `${undos + more} u did not put the note back: ${left}` : `it took ${undos + more} u, not ${undos}, to put the note back`)
      }
    }
  } catch (error) { problems.push(`could not do it: ${error.message.split('\n')[0]}`) }
  await toNormal()
  const broke = await stopped()
  if (broke) problems.push(`the window stopped: ${broke}`)
  const errors = newErrors(errorsAt)
  if (errors.length) problems.push(`errors: ${errors.slice(0, 2).join(' / ').slice(0, 300)}`)
  if (problems.length) await shot(`vim-${kind}-${label}`)
  check(`vim, ${kind}: ${label}`, !problems.length, problems.join(' || '))
}
/** Pill and mode while a key holds the note in Insert or Visual. */
const pillSays = async (mode, word) => { await wait(120); const st = await state(); return st.mode === mode && st.pill === word ? [] : [`while in ${word} the note says “${st.mode}” and the pill “${st.pill}”`] }

/** The line the margin's numbers send `n` lines down (dir 1) or up (-1) from the caret, or null without numbers to go by. */
const numberedTarget = (n, dir) => h.evaluate(([ED, n, dir]) => {
  if (localStorage.getItem('vimLines') !== 'on') return null
  const all = [...document.querySelectorAll(ED)].filter((one) => one.editor && one.checkVisibility())
  const ed = all.find((one) => one.closest('[data-open]')) ?? all[0]
  const marks = [...document.querySelectorAll('[data-open] .mf-lines .mf-line')].filter((one) => one.checkVisibility() && one.textContent.trim())
  const here = marks.find((one) => one.hasAttribute('data-here'))
  if (!ed || !here) return null
  const relative = here.parentElement?.hasAttribute('data-relative')
  const hereTop = here.getBoundingClientRect().top
  const wantWord = relative ? String(n) : String(Number(here.textContent.trim()) + dir * n)
  const target = marks.find((one) => one.textContent.trim() === wantWord && (dir > 0 ? one.getBoundingClientRect().top > hereTop : one.getBoundingClientRect().top < hereTop))
  if (!target) return null
  const r = target.getBoundingClientRect(), box = ed.getBoundingClientRect()
  const at = ed.editor.view.posAtCoords({ left: box.left + 24, top: (r.top + r.bottom) / 2 })
  if (!at) return null
  const $p = ed.editor.state.doc.resolve(at.pos)
  return { words: $p.parent.textContent.slice(0, 30), mark: wantWord }
}, [ED, n, dir]).catch(() => null)

async function vimKind(kind) {
  const K = KINDS[kind]
  const t = K.words
  const replace = (st, i, text) => textsOf(st).map((one, k) => (k === i ? text : one))
  const insertAt = (st, at, text) => { const all = textsOf(st); return [...all.slice(0, at), text, ...all.slice(at)] }
  const keys = (letters) => async () => { await h.keyboard.type(letters, { delay: 40 }) }

  await vimStep(kind, 'dd takes its line away, and only it', keys('dd'), (b, a, i) => against(textsOf(a), textsOf(b).filter((_, k) => k !== i)))
  const copied = (below) => (b, a, i) => {
    const wrong = against(textsOf(a), insertAt(b, below ? i + 1 : i, t))
    if (wrong) return wrong
    const copy = a.lines[below ? i + 1 : i]
    if (!copy || kindOf(copy.chain) !== kindOf(b.lines[i].chain) || depth(copy.chain) !== depth(b.lines[i].chain)) return `the copy is a ${copy ? copy.chain.join(' › ') : 'nothing'}, the line a ${b.lines[i].chain.join(' › ')}`
    if (a.caret !== (below ? i + 1 : i)) return `the caret is on line ${a.caret}, not on the copy ${below ? 'under' : 'over'} it (${below ? i + 1 : i})`
    return ''
  }
  await vimStep(kind, 'yy then p puts a copy of the line under it, the same kind, the caret on the copy', keys('yyp'), copied(true))
  await vimStep(kind, 'yy then P puts a copy of the line over it, the same kind, the caret on the copy', keys('yyP'), copied(false))
  const opened = (below, words) => (b, a, i) => {
    const at = below ? i + 1 : i
    const wrong = against(textsOf(a), insertAt(b, at, words))
    if (wrong) return wrong
    const made = a.lines[at], was = b.lines[i].chain
    const home = was.length === 1 ? made.chain.length === 1 : made.chain[0] === was[0] && depth(made.chain) === depth(was)
    return home ? '' : `the new line is a ${made.chain.join(' › ')}, beside a ${was.join(' › ')}`
  }
  await vimStep(kind, 'o opens a line under it in the same block, Insert said while typing', async () => { await h.keyboard.type('o'); const mid = await pillSays('insert', 'Insert'); await type('Opened below'); await h.keyboard.press('Escape'); return mid }, opened(true, 'Opened below'))
  await vimStep(kind, 'O opens a line over it in the same block, Insert said while typing', async () => { await h.keyboard.type('O'); const mid = await pillSays('insert', 'Insert'); await type('Opened above'); await h.keyboard.press('Escape'); return mid }, opened(false, 'Opened above'))
  await vimStep(kind, 'x takes its first letter', keys('x'), (b, a, i) => against(textsOf(a), replace(b, i, t.slice(1))))
  await vimStep(kind, 'x, u, ⌃R and . : the letter gone, back, gone again, and a second one gone', async (b, i) => {
    const mid = []
    await h.keyboard.type('x'); await wait(120)
    await h.keyboard.type('u'); await wait(140)
    const back = await state(); if (back.lines[i]?.text !== t) mid.push(`after u the line reads “${back.lines[i]?.text}”`)
    await h.keyboard.press('Control+r'); await wait(140)
    const again = await state(); if (again.lines[i]?.text !== t.slice(1)) mid.push(`after ⌃R the line reads “${again.lines[i]?.text}”`)
    await h.keyboard.type('.'); await wait(140)
    return mid
  }, (b, a, i) => against(textsOf(a), replace(b, i, t.slice(2))), { undos: 2 })
  await vimStep(kind, 'V says Visual, then d takes its line away', async () => { await h.keyboard.type('V'); const mid = await pillSays('visualLine', 'Visual'); await h.keyboard.type('d'); return mid }, (b, a, i) => against(textsOf(a), textsOf(b).filter((_, k) => k !== i)))
  await vimStep(kind, 'V then y leaves the note as it was and back in Normal, then p puts the copy under it', async () => { await h.keyboard.type('V'); const mid = await pillSays('visualLine', 'Visual'); await h.keyboard.type('y'); await wait(120); const st = await state(); if (st.mode !== 'normal') mid.push(`after y the note is in “${st.mode}”`); await h.keyboard.type('p'); return mid }, copied(true))
  await vimStep(kind, `V then > ${K.nests ? 'nests the item under the one before it' : K.code ? 'puts two spaces before the code line' : 'leaves a line that cannot nest as it was'}`, async () => { await h.keyboard.type('V'); const mid = await pillSays('visualLine', 'Visual'); await h.keyboard.type('>'); return mid }, (b, a, i) => {
    if (K.code) return against(textsOf(a), replace(b, i, `  ${t}`))
    const wrong = against(textsOf(a), textsOf(b))
    if (wrong) return wrong
    const was = depth(b.lines[i].chain), now = depth(a.lines[i].chain)
    if (K.nests) return now === was + 1 ? '' : `nested ${was} deep before, ${now} after: not one deeper`
    return now === was && same(a.lines[i].chain, b.lines[i].chain) ? '' : `it changed: ${b.lines[i].chain.join(' › ')} → ${a.lines[i].chain.join(' › ')}`
  }, { undos: K.nests || K.code ? 1 : 0 })
  const word = (text, to) => [text.replace(/^\w+/, to), text.replace(/^[A-Za-z0-9]+/, to)]
  await vimStep(kind, 'ciw changes its first word', async () => { await h.keyboard.type('ciw'); const mid = await pillSays('insert', 'Insert'); await type('Swapped'); await h.keyboard.press('Escape'); return mid }, (b, a, i) => (word(t, 'Swapped').includes(a.lines[i]?.text) ? against(textsOf(a), replace(b, i, a.lines[i].text)) : `the line reads “${a.lines[i]?.text}”, wanted “${word(t, 'Swapped')[0]}”`))
  await vimStep(kind, 'dw takes its first word', keys('dw'), (b, a, i) => (word(t, '').map((one) => one.replace(/^\s+/, '')).includes(a.lines[i]?.text) ? against(textsOf(a), replace(b, i, a.lines[i].text)) : `the line reads “${a.lines[i]?.text}”, wanted “${t.replace(/^\w+\s*/, '')}”`))
  await vimStep(kind, 'A writes at its end', async () => { await h.keyboard.type('A'); const mid = await pillSays('insert', 'Insert'); await type(' tail'); await h.keyboard.press('Escape'); return mid }, (b, a, i) => against(textsOf(a), replace(b, i, `${t} tail`)))
  await vimStep(kind, 'I writes at its start', async () => { await h.keyboard.type('$'); await h.keyboard.type('I'); const mid = await pillSays('insert', 'Insert'); await type('head '); await h.keyboard.press('Escape'); return mid }, (b, a, i) => against(textsOf(a), replace(b, i, `head ${t}`)))
  await vimStep(kind, 'gg goes to the note\'s first line, G to its last', async () => {
    const mid = []
    await h.keyboard.type('gg'); await wait(150)
    const up = await state()
    if (up.caret !== 0) mid.push(`gg put the caret on line ${up.caret} (“${up.lines[up.caret]?.text?.slice(0, 20)}”), not the first`)
    await h.keyboard.type('G'); await wait(150)
    const down = await state()
    const lastFull = down.lines.map((one) => one.text).findLastIndex((one) => one !== '')
    if (down.caret !== down.lines.length - 1 && down.caret !== lastFull) mid.push(`G put the caret on line ${down.caret} (“${down.lines[down.caret]?.text?.slice(0, 20)}”), not the last (${down.lines.length - 1})`)
    return mid
  }, (b, a) => against(textsOf(a), textsOf(b)), { undos: 0 })
  await vimStep(kind, '5j and 5k move by the margin\'s numbers and come back to the line', async (b, i) => {
    const mid = []
    let first = 1, target = await numberedTarget(5, 1)
    if (!target) { const up = await numberedTarget(5, -1); if (up) { first = -1; target = up } }
    await h.keyboard.type(first > 0 ? '5j' : '5k'); await wait(200)
    const moved = await state()
    const landed = moved.lines[moved.caret]?.text ?? ''
    if (target) { if (!(landed.startsWith(target.words.slice(0, 20)) || (landed && target.words.includes(landed.slice(0, 20))))) mid.push(`${first > 0 ? '5j' : '5k'} landed on “${moved.lines[moved.caret]?.text?.slice(0, 24)}”, the margin's ${target.mark} is beside “${target.words}”`) }
    else { console.log(`NOTE  vim, ${kind}: no line numbers to count by (or “Jump by line numbers” off): 5j and 5k checked as a move away and back`); if (moved.caret === i) mid.push(`${first > 0 ? '5j' : '5k'} did not move the caret off its line`) }
    await h.keyboard.type(first > 0 ? '5k' : '5j'); await wait(200)
    const back = await state()
    if (back.caret !== i) mid.push(`and back, the caret is on “${back.lines[back.caret]?.text?.slice(0, 24)}”, not “${t}”`)
    return mid
  }, (b, a) => against(textsOf(a), textsOf(b)), { undos: 0 })
}

if (VIM_PARTS.length) {
  try {
    const turned = await vimOn()
    check('vim: Vim keys on by its switch in Settings', turned.now === 'true', JSON.stringify(turned))
    await buildVimNote()
    await caretOn('Heading alpha words')
    const rest = await state()
    check('vim: the new page rests in Normal, no pill while in Normal', rest.mode === 'normal' && !rest.pill, JSON.stringify({ mode: rest.mode, pill: rest.pill }))
    for (const part of VIM_PARTS) for (const kind of PART_KINDS[part]) {
      if (late()) { check(`${part}: did not finish: stopped before “${kind}” at ${Math.round(BUDGET / 1000)} s`, false, 'a run stopped by time is not a result'); break }
      if (!(await find({ words: KINDS[kind].words }))) { check(`vim, ${kind}: its line is in the note to walk`, false, `no “${KINDS[kind].words}”`); continue }
      await vimKind(kind)
    }
  } catch (error) {
    check('owner-vim ran to the end', false, error.message.split('\n').slice(0, 3).join(' | '))
    await shot('owner-vim-stopped')
  }
}

// ======================= owner-type: a page typed at speed, then ⌘Z all the way back and ⇧⌘Z all the way forward
/** Pointed at, the block's grip; held, carried to `to` (a point), let go. From editor-stress. Says whether a drop place showed. */
async function carry(spec, to) {
  const at = await find(spec)
  if (!at) throw new Error(`no ${spec.words ?? spec.kind} to carry`)
  await frame()
  const point = { x: at.x + 20, y: at.y }
  await h.mouse.move(point.x, point.y, { steps: 3 })
  const band = { top: (at.line?.top ?? at.top) - 10, bottom: (at.line?.bottom ?? at.bottom) + 10 }
  const ready = await h.waitForFunction((band) => { const g = document.querySelector('[data-open] .tiptap-drag-handle-grip')?.getBoundingClientRect(); const y = g && (g.top + g.bottom) / 2; return !!g?.height && y >= band.top - 30 && y <= band.bottom + 30 }, band, { timeout: 3000 }).then(() => true, () => false)
  if (!ready) throw new Error('no grip showed beside the line')
  const g = await h.locator('[data-open] .tiptap-drag-handle-grip').boundingBox()
  await h.mouse.move(g.x + g.width / 2, g.y + g.height / 2, { steps: 3 }); await wait(80)
  await h.mouse.down()
  const target = await to()
  let sign = false
  const sx = g.x + g.width / 2, sy = g.y + g.height / 2
  for (let i = 1; i <= 12; i++) {
    await h.mouse.move(sx + ((target.x - sx) * i) / 12, sy + ((target.y - sy) * i) / 12, { steps: 2 }); await wait(30)
    if (i >= 9 && !sign) sign = await h.evaluate(() => [...document.querySelectorAll('.prosemirror-dropcursor-block, .prosemirror-dropcursor-inline, [data-drop-line], [data-drop-room], .mf-column-drop, .mf-drop-beside')].some((one) => { const r = one.getBoundingClientRect(); return ((r.width > 1 || r.height > 1) && one.checkVisibility({ opacityProperty: true })) || one.classList.contains('mf-drop-beside') }))
  }
  await wait(450)
  await h.mouse.up(); await wait(400)
  return sign
}

if (ONLY.includes('owner-type')) {
  try {
    await freshPage('Typed at speed')
    await ensureInsert()
    const P1 = 'First paragraph about the river walk, written fast.', P2 = 'Second paragraph, with a footnote here', P3 = 'Third paragraph to carry beside the first.'
    await type(`${P1}`, 12); await h.keyboard.press('Enter')
    // "/" mid-sentence: a footnote after "here"; its note written, then back to the page.
    await type(`${P2} /Footnote`, 12); await wait(350); await h.keyboard.press('Enter'); await wait(400)
    await ensureInsert(); await type('Footnote words', 12); await wait(150)
    await toNormal(); await putAway()
    await afterLine('Second paragraph'); await ensureInsert()
    await type(P3, 12); await h.keyboard.press('Enter')
    await type('- List first item', 12); await h.keyboard.press('Enter'); await type('List second item', 12); await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
    await type('> Quote first line', 12); await h.keyboard.press('Shift+Enter'); await type('Quote second line', 12); await wait(200)
    await toNormal()
    // The margin note on the first paragraph, by its key.
    const one = await find({ words: 'First paragraph' })
    await h.mouse.click(one.x + 30, one.y); await frame()
    await h.keyboard.press('Meta+Alt+m'); await wait(500)
    const field = h.locator('[data-open] [data-margin-note] .mf-margin-text').first()
    if (await field.count() && !(await h.evaluate(() => !!document.activeElement?.closest('[data-margin-note]')))) await field.click()
    await ensureInsert(); await type('Margin words', 12); await h.keyboard.press('Escape'); await wait(300)
    await toNormal(); await putAway()
    // A picture, pasted on a line of its own under the second paragraph.
    await afterLine('Second paragraph'); await ensureInsert()
    await paste(h, { files: [{ name: 'Screenshot.jpg', type: 'image/jpeg', bytes: [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))] }] })
    await h.waitForFunction((ED) => { let src = ''; [...document.querySelectorAll(ED)].find((one) => one.editor && one.checkVisibility())?.editor.state.doc.descendants((node) => { if (node.type.name === 'image') src = String(node.attrs.src ?? '') }); return src.startsWith('haligtree://') }, ED, { timeout: 8000 }).catch(() => {})
    await toNormal(); await putAway()
    // The third paragraph carried by its grip to the right of the first: two columns.
    let sign = false
    try { sign = await carry({ words: 'Third paragraph' }, async () => { const b = await find({ words: 'First paragraph' }); return { x: b.right - 14, y: (b.line ?? b).top + 10 } }) } catch (error) { console.log(`NOTE  the drag: ${error.message.split('\n')[0]}`) }
    await h.mouse.move(5, 5); await wait(500); await putAway()
    const facts = await h.evaluate((ED) => {
      const all = [...document.querySelectorAll(ED)].filter((one) => one.editor && one.checkVisibility())
      const doc = (all.find((one) => one.closest('[data-open]')) ?? all[0]).editor.state.doc
      const out = { paragraphs: [], list: [], quote: null, footnote: false, footnoteWords: false, margin: null, columns: [], picture: false }
      doc.descendants((node, pos) => {
        const $p = doc.resolve(pos)
        const inside = []; for (let d = 1; d <= $p.depth; d++) inside.push($p.node(d).type.name)
        if (node.type.name === 'paragraph' && !inside.length) out.paragraphs.push(node.textContent.slice(0, 50))
        if (node.type.name === 'listItem' && node.textContent) out.list.push(node.textContent)
        if (node.type.name === 'blockquote') { let breaks = 0; node.descendants((k) => { if (k.type.name === 'hardBreak') breaks++ }); out.quote = { words: node.textContent, breaks } }
        if (node.type.name === 'footnoteReference') out.footnote = true
        if (/footnote/i.test(node.type.name) && node.textContent.includes('Footnote words')) out.footnoteWords = true
        if (node.attrs?.margin) out.margin = { on: node.textContent.slice(0, 24), note: String(node.attrs.margin) }
        if (node.type.name === 'columns') node.forEach((col) => out.columns.push(col.textContent.slice(0, 30)))
        if (node.type.name === 'image' && String(node.attrs.src ?? '').startsWith('haligtree://')) out.picture = true
      })
      return out
    }, ED)
    console.log('TYPED', JSON.stringify(facts))
    check('type: three paragraphs typed at speed, each with its words', [P1, P2, P3].every((p) => JSON.stringify(facts).includes(p.slice(0, 30))), JSON.stringify(facts.paragraphs))
    check('type: "- " made a bulleted list holding both items', facts.list.length >= 2 && facts.list.some((one) => one.includes('List first item')) && facts.list.some((one) => one.includes('List second item')), JSON.stringify(facts.list))
    check('type: "> " made a quote, its ⇧↵ a second line inside it', !!facts.quote && facts.quote.words.includes('Quote first line') && facts.quote.words.includes('Quote second line') && facts.quote.breaks >= 1, JSON.stringify(facts.quote))
    check('type: "/Footnote" mid-sentence put a footnote after the words, its note holding what was typed', facts.footnote && facts.footnoteWords && JSON.stringify(facts.paragraphs).includes('with a footnote here'), JSON.stringify({ footnote: facts.footnote, words: facts.footnoteWords }))
    check('type: ⌥⌘M put a margin note on the first paragraph, its words kept', !!facts.margin && facts.margin.on.startsWith('First paragraph') && facts.margin.note.includes('Margin words'), JSON.stringify(facts.margin))
    check('type: the third paragraph dragged beside the first made two columns holding both', facts.columns.length >= 2 && facts.columns.some((one) => one.startsWith('First paragraph')) && facts.columns.some((one) => one.startsWith('Third paragraph')), JSON.stringify({ columns: facts.columns, dropSign: sign }))
    check('type: the pasted picture is in the note, kept in the book', facts.picture, JSON.stringify(facts.picture))
    const seenNow = wrongOnScreen(await onScreen())
    check('type: the whole note: nothing over words, no margin note on words, nothing sideways', !seenNow.length, seenNow.join(' || '))
    if (seenNow.length) await shot('type-built-wrong')
    await shot('type-built')
    // ⌘Z all the way back, ⇧⌘Z all the way forward.
    const built = await snap()
    await toNormal()
    const anyLine = await find({ words: 'Quote second line' })
    if (anyLine) { await h.mouse.click(anyLine.x + 10, anyLine.y); await wait(120); await toNormal() }
    const empty = () => h.evaluate((ED) => { const all = [...document.querySelectorAll(ED)].filter((one) => one.editor && one.checkVisibility()); const doc = (all.find((one) => one.closest('[data-open]')) ?? all[0]).editor.state.doc; let margin = false; doc.descendants((n) => { if (n.attrs?.margin) margin = true }); return doc.textContent === '' && doc.childCount <= 1 && !margin && doc.firstChild?.type.name === 'paragraph' }, ED)
    let presses = 0
    while (presses < 600 && !(await empty())) { for (let i = 0; i < 10; i++) await h.keyboard.press('Meta+z'); presses += 10; await wait(40) }
    const broke1 = await stopped()
    check('type: ⌘Z goes back through everything to the empty page', (await empty()) && !broke1, `after ${presses} presses: ${(await snap()).slice(0, 300)}${broke1 ? ` the window stopped: ${broke1}` : ''}`)
    if (!(await empty())) await shot('type-undo-not-empty')
    let ahead = 0
    while (ahead < 620 && diff(built, await snap())) { for (let i = 0; i < 10; i++) await h.keyboard.press('Meta+Shift+z'); ahead += 10; await wait(40) }
    const left = diff(built, await snap())
    check('type: ⇧⌘Z comes forward again to the whole note', !left, left)
    if (left) await shot('type-redo-not-whole')
    const after = wrongOnScreen(await onScreen())
    check('type: forward again, nothing over words, no margin note on words', !after.length, after.join(' || '))
  } catch (error) {
    check('owner-type ran to the end', false, error.message.split('\n').slice(0, 3).join(' | '))
    await shot('owner-type-stopped')
  }
}

try {
  check('no page errors in the whole run', !newErrors(0).length, newErrors(0).slice(0, 3).join(' / ').slice(0, 400))
} finally {
  console.log(`NOTE  time: ${ONLY.join(',')}${OWNER ? ' (owner setup)' : ''} took ${Math.round((Date.now() - started) / 1000)}s`)
  await c.close()
}
done()
