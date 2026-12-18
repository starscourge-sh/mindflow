// Break the pages: a person who pokes at every page the way the owner does (the owner, 18 Dec: "break the system i mean
// break the system", "suspicious that that is all you found, considering that not long after i try to break the app, i
// find issues", "this is literally why we created the idea of the visual checks"). What they hit by poking: things drawn
// far from the pointer, jumping, words over words, a window that stops, a drop refused.
//
// Every step is checked two ways: nothing broke (the window runs, no page error, nothing left open behind, no words on
// other words, nothing running off sideways), AND the action did what it promises (the page zoomed, the note moved,
// the first result holds the words typed). A step that fails takes a picture into QA_SHOTS; each part takes pictures at
// its key moments too. Frames stay on (never QA_FRAMES=none): the sheets are read against "What the Pictures Check".
//
// Ways in covered, per part (light, then dark; the run's window, then 900x700, then wide):
//   pages-reader   Books by ⌘K, a PDF found by the shelf's search and opened from its panel; scrolled fast by the wheel,
//                  zoomed by ⌘+ ⌘− and by a pinch (⌃ and the wheel), words picked by the mouse within a page and across
//                  a page break, highlighted from the right-click, a note added to a highlight ("Keep as a gem", then
//                  "Why keep this?"), a highlight removed and taken back, the highlights list (Details) and a jump from
//                  it, a note opened by ⌘K mid-selection and ⌘[ back, the window narrow and wide, dark, the book
//                  left and opened again
//   pages-lists    Writing from the sidebar: three pages made with “New” (a plain one, one named with 300 letters, one
//                  with emoji and Hebrew and Arabic words), a folder by ⌃⌘N, a page dragged into it and out again, a
//                  page dragged onto the Bin and “Undo”, keys pressed mid-drag, ⌘A ⌫ ⌘Z, a right-click on several
//                  picked, every order in Display's Sort and every View as; Gems: a gem kept in a new folder by its
//                  right-click; the list narrow and dark
//   pages-home     Home from the sidebar: scrolled top to foot, each chip, every button on it pressed once and come back
//                  from, every fold opened and closed; narrow; dark; the Feed by ⌘K: scrolled to its end, each of a
//                  post's buttons, a quote opened and ⌘[ back
//   pages-search   ⌘K: a word typed fast, ⌫ to empty, 2,000 letters pasted, a word in each of seven scripts, the arrows
//                  past the end and the start, Enter on a result, Esc while it is still finding, ⌘K with a menu open,
//                  ⌘K twice; narrow and dark
//   pages-capture  quick capture brought up by the app's own call (window.api.showPrompt, as its key does; never the
//                  global key on the real screen): words typed, junk pasted and ⌘Z, a "/" command, the main window
//                  clicked into mid-word, Esc with words, ⌘W with words, a picture pasted, ⌘↵ sends it to the Inbox
//
// Set up only through the screen: pages, folders, highlights and notes are made by clicks and keys. The app's own book
// is only read (window.api, c.v) to check what a step did. Pastes are paste events carrying their data
// (qa/pasteboard.mjs), never the Mac's clipboard. Every wait has an at-the-latest; nothing outlives the run.
//   QA_ONLY=<part>[,<part>]  (default: pages-reader). Each part is its own launch, each under 5 minutes:
//   qa/run-one.sh out-x break-pages QA_ONLY=pages-reader QA_SHOTS=/tmp/break-pages
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { paste } from './pasteboard.mjs'
import { dragSeen, letGoSeen } from './drag-seen.mjs'
process.env.QA_ARGS ??= '--sandbox'

const ONLY = (process.env.QA_ONLY ?? 'pages-reader').split(',').map((one) => one.trim()).filter(Boolean)
const SHOTS = process.env.QA_SHOTS ?? null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const started = Date.now()
const WIDE = { width: 1300, height: 860 }
const c = await sandbox(WIDE)
const { h, electron, v } = c
const box = c.page
h.setDefaultTimeout(6000)
const wait = (ms) => h.waitForTimeout(ms)
let PART = ONLY[0]
const shot = async (name) => {
  if (!SHOTS) return
  const file = `break-pages-${PART}-${name}`.replace(/[^\w.-]+/g, '-').slice(0, 110)
  await h.screenshot({ path: join(SHOTS, `${file}.png`) }).catch(() => {})
}
const boxShot = async (name) => SHOTS && box.screenshot({ path: join(SHOTS, `break-pages-${PART}-box-${name}`.replace(/[^\w.-]+/g, '-').slice(0, 110) + '.png') }).catch(() => {})
/** Asked again until it holds, for at most `ms`: a step that never comes fails, it never hangs the run. */
const waitFor = async (test, ms = 6000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test().catch(() => false)) return true; await wait(120) } return false }
const count = (sel) => h.locator(sel).count()
const type = (words, delay = 12) => h.keyboard.type(words, { delay })
const q = (value) => JSON.stringify(String(value))

// --- what every step reads, whatever the page (the editor walk's helpers, for any page)
const stopped = () => h.evaluate(() => document.querySelector('[data-broken]')?.textContent?.slice(0, 200) ?? '').catch(() => 'the window is gone')
const newErrors = (from) => c.errors.slice(from).filter((one) => /PAGEERROR/.test(one) && !/ResizeObserver loop/.test(one))
/** Menus, lists and dialogs still up (a tip or a notice is not one). */
const stillOpen = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], .tiptap-slash-menu, .tiptap-block-menu, [data-search-sheet]')]
  .filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 4 && one.getAttribute('data-state') !== 'closed')
  .map((one) => `${one.getAttribute('role') ?? one.className.toString().split(' ')[0]}:${(one.getAttribute('aria-label') ?? one.textContent).trim().slice(0, 40)}`)).catch(() => [])
const putAway = async () => { for (let i = 0; i < 4 && (await stillOpen()).length; i++) { await h.keyboard.press('Escape'); await wait(150) } }
/**
 * Words drawn on other words anywhere in `scope` (every visible match): each run of words is read where it is really
 * seen, cut to the boxes that clip it, so a row scrolled out of its list is not counted. Layers that float over a page
 * on purpose (a menu, a dialog, a notice, the carried card, a PDF's invisible text layer) are left out.
 */
const wordsOverWords = (scope) => h.evaluate((scope) => {
  const roots = [...document.querySelectorAll(scope)].filter((one) => one.checkVisibility())
  const LAYER = '[role="menu"], [role="dialog"], [role="tooltip"], [role="listbox"], [data-toast], [data-sonner-toast], [data-carried-card], [data-drag-card], [data-split-card], .mf-drag-picture, .textLayer, .katex-mathml, [aria-hidden="true"]'
  const clips = new Map()
  const clipOf = (el) => {
    if (clips.has(el)) return clips.get(el)
    let box = { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
    // From the words' own box up: a title cut with "…" or clamped to two lines clips itself, and its hidden rest (the
    // third line under a clamp, the tail past the "…") is not on screen (Home's "A year ago today" title over its “Open”).
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const st = getComputedStyle(e)
      if (st.overflowX !== 'visible' || st.overflowY !== 'visible' || st.clipPath !== 'none') {
        const r = e.getBoundingClientRect()
        box = { left: Math.max(box.left, r.left), top: Math.max(box.top, r.top), right: Math.min(box.right, r.right), bottom: Math.min(box.bottom, r.bottom) }
      }
    }
    clips.set(el, box)
    return box
  }
  const hiddenUp = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { const st = getComputedStyle(e); if (st.clip === 'rect(0px, 0px, 0px, 0px)' || (st.overflow === 'hidden' && e.getBoundingClientRect().width <= 1)) return true } return false }
  const rects = []
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n && rects.length < 900; n = walker.nextNode()) {
      const el = n.parentElement
      if (!el || !n.textContent.trim() || el.closest(LAYER) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || hiddenUp(el)) continue
      const clip = clipOf(el)
      const range = document.createRange(); range.selectNodeContents(n)
      for (const raw of range.getClientRects()) {
        const r = { left: Math.max(raw.left, clip.left), top: Math.max(raw.top, clip.top), right: Math.min(raw.right, clip.right), bottom: Math.min(raw.bottom, clip.bottom) }
        if (r.right - r.left > 2 && r.bottom - r.top > 4) rects.push({ r, h: raw.height, n, words: n.textContent.trim().slice(0, 24) })
      }
    }
  }
  const hits = []
  for (let i = 0; i < rects.length && hits.length < 4; i++) for (let j = i + 1; j < rects.length && hits.length < 4; j++) {
    const a = rects[i], b = rects[j]
    if (a.n === b.n) continue
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), hh = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
    if (w > 3 && hh > Math.min(a.h, b.h) * 0.45) hits.push(`“${a.words}” on “${b.words}” at ${Math.round(a.r.left)},${Math.round(a.r.top)}`)
  }
  return hits
}, scope).catch((error) => [`could not read the words: ${error.message.split('\n')[0]}`])
/** The page's own scroller, or the window, running off sideways. */
const sideways = (scope) => h.evaluate((scope) => {
  const out = []
  if (document.scrollingElement.scrollWidth > innerWidth + 2) out.push(`the window scrolls sideways (${document.scrollingElement.scrollWidth} > ${innerWidth})`)
  for (const root of [...document.querySelectorAll(scope)].filter((one) => one.checkVisibility())) {
    for (const one of [root, ...root.querySelectorAll('[data-page-scroll]')]) {
      if (!one.matches('[data-page], [data-page-scroll]')) continue
      if (getComputedStyle(one).overflowX === 'visible') continue
      if (one.scrollWidth > one.clientWidth + 2) out.push(`${one.getAttribute('data-page') ?? 'the page'} scrolls sideways (${one.scrollWidth} > ${one.clientWidth})`)
    }
  }
  return out.join('; ')
}, scope).catch(() => '')
/**
 * One step and its checks: `run` does it and returns what it found wrong with what it promised (a list, or nothing).
 * Then the hard way, as everywhere: the window still runs, no page error, nothing left open behind (`layers`), no words
 * on other words in `scope`, nothing running off sideways (`side`).
 */
const step = async (label, run, { scope = '[data-page], aside', layers = true, side = true } = {}) => {
  const errorsAt = c.errors.length
  let problems = []
  try { problems = [...((await run()) ?? [])] } catch (error) { problems = [`could not do it: ${error.message.split('\n')[0]}`] }
  problems = problems.filter(Boolean)
  await wait(250)
  const over = await wordsOverWords(scope); if (over.length) problems.push(`words over words: ${over.join('; ')}`)
  if (side) { const off = await sideways(scope); if (off) problems.push(off) }
  if (layers) { const open = await stillOpen(); if (open.length) problems.push(`left open behind: ${open.join(', ')}`); await putAway() }
  const broke = await stopped(); if (broke) problems.push(`the window stopped: ${broke}`)
  const errors = newErrors(errorsAt); if (errors.length) problems.push(`errors: ${errors.slice(0, 2).join(' / ').slice(0, 300)}`)
  if (problems.length) await shot(`fail-${label}`)
  check(`${PART}: ${label}`, problems.length === 0, problems.join(' || '))
  return problems.length === 0
}
/** ⌘K, the words, Enter: the way a person goes anywhere they do not know the place of. */
const SEARCH = '[role=dialog][aria-label=Search]'
const cmdk = async (words, { enter = true } = {}) => {
  await putAway()
  await h.keyboard.press('Meta+k')
  await h.locator(`${SEARCH} input`).first().waitFor({ timeout: 3000 })
  await type(words, 20); await wait(800)
  if (enter) { await h.keyboard.press('Enter'); await wait(1000) }
}
const shown = (sel) => h.evaluate((sel) => [...document.querySelectorAll(sel)].some((one) => one.checkVisibility() && one.getBoundingClientRect().height > 0), sel).catch(() => false)
const onPage = (id) => shown(`[data-page="${id}"]`)
const toastSaid = () => h.evaluate(() => [...document.querySelectorAll('[data-toast], [role="status"]')].filter((one) => one.getBoundingClientRect().width).map((one) => one.textContent.trim()).join(' | ')).catch(() => '')
const undoInToast = () => h.locator('[data-toast] button, [data-sonner-toast] button, [role="status"] button').filter({ hasText: /^Undo/ }).first()

// ===================================================================== pages-reader
async function partReader() {
  const R = '.pdf-reader'
  const SCROLL = '.pdf-reader .pdf-reader-scroll'
  const scope = '.pdf-reader'
  /** A reader tool by its name, on the bar, or behind "More" when a narrow pane folds the tools away (pdf-reader.mjs). */
  const tool = async (label) => {
    const on = h.locator(`.pdf-reader .pdf-reader-bar button[aria-label="${label}"]:visible`).first()
    if (await on.count()) return on.click()
    const row = `[data-fit-menu] :is([data-tool="${label}"], button[aria-label="${label}"])`
    if (!(await count(row))) { await h.click('.pdf-reader .pdf-reader-bar button[aria-label="More"]'); await wait(300) }
    await h.click(row)
  }
  const field = () => h.evaluate(() => document.querySelector('.pdf-reader-page-field')?.value ?? null)
  const scrollTop = () => h.evaluate((s) => Math.round(document.querySelector(s)?.scrollTop ?? -1), SCROLL)
  const pageWidth = () => h.evaluate(() => Math.round(document.querySelector('.pdf-reader .pdf-page')?.getBoundingClientRect().width ?? 0))
  /** Pages in sight that are still blank: no drawing on them once the reader has had its moment. */
  const blankInSight = () => h.evaluate((s) => {
    const view = document.querySelector(s)?.getBoundingClientRect()
    if (!view) return ['no reader']
    return [...document.querySelectorAll('.pdf-reader .pdf-page')].filter((one) => { const r = one.getBoundingClientRect(); return r.bottom > view.top + 40 && r.top < view.bottom - 40 })
      .filter((one) => { const canvas = one.querySelector('canvas'); return !canvas || !canvas.width }).map((one) => `p. ${one.dataset.page}`)
  }, SCROLL)
  /** Every highlight band in sight that does not sit on a run of the page's words. */
  const marksOffWords = () => h.evaluate(() => {
    const out = []
    let seen = 0
    for (const mark of document.querySelectorAll('.pdf-reader .pdf-mark:not(.is-find)')) {
      const m = mark.getBoundingClientRect()
      if (m.width < 2 || m.bottom < 0 || m.top > innerHeight) continue
      seen++
      const spans = [...(mark.closest('.pdf-page')?.querySelectorAll('.textLayer span') ?? [])].filter((s) => s.textContent.trim() && !s.querySelector('span')).map((s) => s.getBoundingClientRect())
      const on = spans.some((r) => { const w = Math.min(m.right, r.right) - Math.max(m.left, r.left); const cy = (r.top + r.bottom) / 2; return w > Math.min(m.width, r.width) * 0.5 && cy > m.top - 3 && cy < m.bottom + 3 })
      if (!on) out.push(`a mark at ${Math.round(m.left)},${Math.round(m.top)} on p. ${mark.closest('.pdf-page')?.dataset.page} lies on no words`)
    }
    return { seen, out }
  })
  /** A run of words in sight on the page most in view, long enough to pick: its box and words. */
  const wordsInSight = (min = 14, page = null) => h.evaluate(([s, min, page]) => {
    const view = document.querySelector(s).getBoundingClientRect()
    const spans = [...document.querySelectorAll(`.pdf-reader .pdf-page${page ? `[data-page="${page}"]` : ''} .textLayer span`)].filter((one) => !one.querySelector('span') && one.textContent.trim().length >= min)
      .map((one) => ({ one, r: one.getBoundingClientRect() })).filter(({ r }) => r.top > view.top + 30 && r.bottom < view.bottom - 30 && r.left > view.left && r.right < view.right && r.width > 40)
    const pick = spans[Math.floor(spans.length / 3)]
    if (!pick) return null
    const all = [...document.querySelectorAll('.pdf-reader .textLayer span')]
    return { words: pick.one.textContent, page: pick.one.closest('.pdf-page').dataset.page, at: all.indexOf(pick.one), left: pick.r.left, right: pick.r.right, top: pick.r.top, bottom: pick.r.bottom }
  }, [SCROLL, min, page])
  /** Words picked as a hand picks them: pressed at the start of the run, dragged to its end. */
  const pickWords = async (run) => {
    const y = (run.top + run.bottom) / 2
    await h.mouse.move(run.left + 2, y); await h.mouse.down()
    await h.mouse.move(run.right - 2, y, { steps: 8 }); await h.mouse.up(); await wait(300)
    return h.evaluate(() => getSelection().toString().replace(/\s+/g, ' ').trim())
  }
  const highlights = async (src) => (await v('pdf:highlights', src).catch(() => [])) ?? []
  const rightClickSelection = async () => {
    const at = await h.evaluate(() => { const sel = getSelection(); if (!sel.rangeCount) return null; const r = sel.getRangeAt(0).getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 } })
    if (!at) throw new Error('nothing picked to right-click')
    await h.mouse.click(at.x, at.y, { button: 'right' }); await wait(450)
  }
  const menuRow = (re) => h.locator('[role="menu"] :is([role="menuitem"], [role="menuitemradio"])').filter({ hasText: re }).first()
  const goToPage = async (n) => { await h.locator('.pdf-reader-page-field').click(); await h.keyboard.press('Meta+a'); await type(String(n)); await h.keyboard.press('Enter'); await wait(900) }
  const highlight = async () => {
    const run = await wordsInSight()
    if (!run) throw new Error('no run of words in sight to pick')
    const picked = await pickWords(run)
    if (!picked) throw new Error('dragging across the words picked nothing')
    await rightClickSelection()
    await menuRow(/^Highlight/).click({ timeout: 3000 })
    await wait(900)
    return { run, picked }
  }

  // 1. In by ⌘K, as a person who does not know where Books lives; a PDF found by the shelf's own search.
  let src = null, title = ''
  await step('1. ⌘K "Books" opens the Books page; a PDF found by its search opens in the reader, its first page drawn', async () => {
    await cmdk('Books')
    if (!(await waitFor(() => shown('[data-reading-page]'), 8000))) return ['⌘K "Books" did not open the Books page']
    const books = ((await v('pdf:library').catch(() => [])) ?? []).filter((one) => /\.pdf$/i.test(one.src ?? '') && (one.pages ?? 2) >= 2)
    if (!books.length) return ['the sandbox holds no PDF of two pages or more']
    for (const one of books.slice(0, 4)) {
      const words = String(one.title ?? '').split(/\s+/).filter((w) => /^[\p{L}\p{N}'-]{3,}$/u.test(w)).slice(0, 2).join(' ')
      await h.locator('[data-reading-page]').locator('xpath=ancestor::section[1]').locator('[data-list-search]').first().click()
      await h.keyboard.press('Meta+a'); await type(words || String(one.title).slice(0, 6)); await wait(700)
      const cover = h.locator(`[data-reading-book=${q(one.src)}]`).first()
      if (!(await cover.count())) { await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); continue }
      await cover.click(); await waitFor(() => shown('[data-reading-panel]'), 4000)
      await h.locator('[data-reading-read]').first().click()
      const opened = await waitFor(() => shown('.pdf-reader .pdf-page'), 15000)
      const words2 = opened && (await waitFor(() => h.evaluate(() => [...document.querySelectorAll('.pdf-reader .textLayer span')].some((s) => s.textContent.trim().length > 10)), 8000))
      if (words2) { src = one.src; title = one.title; break }
      await h.keyboard.press('Meta+BracketLeft'); await wait(1200)
    }
    if (!src) return ['no sandbox PDF opened with words to pick on its pages']
    console.log(`NOTE  the reader walk uses “${title}” (${src})`)
    // Its start, at the top: the place a person reads from.
    await h.locator(SCROLL).hover({ position: { x: 30, y: 200 } })
    await h.keyboard.press('g'); await h.keyboard.press('g'); await wait(900)
    const blank = await waitFor(async () => !(await blankInSight()).length, 6000)
    await shot('opened')
    return [!blank && `pages in sight still blank: ${(await blankInSight()).join(', ')}`]
  }, { scope })
  if (!src) return

  // 2. Scrolled fast, down and back: the page moves and says where it is, and no page in sight is left blank.
  await step('2. a fast scroll by the wheel, down and back: the page number follows, and no page in sight is left blank', async () => {
    const b = await h.locator(SCROLL).boundingBox()
    await h.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    const top0 = await scrollTop(), field0 = await field()
    for (let i = 0; i < 14; i++) { await h.mouse.wheel(0, 900); await wait(16) }
    const drawnDown = await waitFor(async () => !(await blankInSight()).length, 5000)
    const top1 = await scrollTop(), field1 = await field()
    await shot('fast-scrolled')
    for (let i = 0; i < 30 && (await scrollTop()) > 0; i++) { await h.mouse.wheel(0, -1600); await wait(16) }
    const drawnUp = await waitFor(async () => !(await blankInSight()).length, 5000)
    const top2 = await scrollTop(), field2 = await field()
    return [
      !(top1 > top0 + 1500) && `the wheel moved the pages only ${top1 - top0}px`,
      field1 === field0 && `the page number stayed ${field0} after scrolling ${top1 - top0}px down`,
      !drawnDown && `after the fast scroll down, still blank: ${(await blankInSight()).join(', ')}`,
      !(top2 <= 2 && field2 === '1') && `back up, it stands at ${top2}px on p. ${field2}, not the first page's top`,
      !drawnUp && 'back at the top, a page in sight is blank'
    ]
  }, { scope })

  // 3. ⌘+ and ⌘−: the pages grow and shrink, and the reader stays on the page it was on.
  await step('3. ⌘+ twice zooms the pages in on the same page; ⌘− twice puts them back', async () => {
    await h.mouse.move(300, 300)
    await h.locator(SCROLL).hover({ position: { x: 40, y: 200 } })
    const w0 = await pageWidth(), f0 = await field()
    await h.keyboard.press('Meta+Equal'); await wait(250); await h.keyboard.press('Meta+Equal'); await wait(900)
    const w1 = await pageWidth(), f1 = await field()
    await shot('zoomed-keys')
    await h.keyboard.press('Meta+Minus'); await wait(250); await h.keyboard.press('Meta+Minus'); await wait(900)
    const w2 = await pageWidth()
    return [
      !(w1 > w0 * 1.12) && `⌘+ twice: the page went from ${w0} to ${w1}px wide`,
      f1 !== f0 && `zooming moved the reader from p. ${f0} to p. ${f1}`,
      Math.abs(w2 - w0) > 3 && `⌘− twice: ${w2}px wide, not back to ${w0}`
    ]
  }, { scope, side: false })

  // 4. A pinch (⌃ and the wheel, as a trackpad's pinch reaches the page): the words under the pointer stay under it.
  await step('4. a pinch over a line of words zooms in and out round the pointer: the words under it stay under it', async () => {
    const run = await wordsInSight()
    if (!run) return ['no run of words in sight to point at']
    const px = run.left + (run.right - run.left) * 0.4, py = (run.top + run.bottom) / 2
    const fraction = 0.4
    const where = () => h.evaluate((at) => { const one = document.querySelectorAll('.pdf-reader .textLayer span')[at]; const r = one?.getBoundingClientRect(); return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom, words: one.textContent } : null }, run.at)
    const off = (r) => (r ? Math.round(Math.hypot(r.left + (r.right - r.left) * fraction - px, (r.top + r.bottom) / 2 - py)) : 9999)
    await h.mouse.move(px, py)
    const w0 = await pageWidth()
    await h.keyboard.down('Control')
    for (let i = 0; i < 5; i++) { await h.mouse.wheel(0, -60); await wait(30) }
    await h.keyboard.up('Control')
    await wait(1100)
    const w1 = await pageWidth(), inR = await where()
    await shot('pinched-in')
    await h.keyboard.down('Control')
    for (let i = 0; i < 5; i++) { await h.mouse.wheel(0, 60); await wait(30) }
    await h.keyboard.up('Control')
    await wait(1100)
    const w2 = await pageWidth(), outR = await where()
    return [
      !(w1 > w0 * 1.15) && `the pinch in did not zoom: ${w0} → ${w1}px`,
      inR?.words !== run.words && `after the pinch the run of words under the pointer is gone (${inR?.words?.slice(0, 30) ?? 'none'})`,
      off(inR) > 28 && `zoomed in, the spot that was under the pointer is now ${off(inR)}px from it`,
      !(w2 < w1 * 0.9) && `the pinch out did not zoom out: ${w1} → ${w2}px`,
      off(outR) > 28 && `zoomed out again, the spot is ${off(outR)}px from the pointer`
    ]
  }, { scope, side: false })
  await h.keyboard.press('Meta+Digit0'); await wait(800)

  // 5. Words picked by the mouse and highlighted from the right-click: the mark sits on those words.
  let first = null
  await step('5. words dragged over and “Highlight” from the right-click: saved with those words, the mark on them', async () => {
    const before = (await highlights(src)).length
    const made = await highlight()
    const after = await highlights(src)
    first = after.find((one) => made.picked.includes(String(one.quote ?? '').slice(0, 12))) ?? after.at(-1)
    const marks = await marksOffWords()
    await shot('highlighted')
    return [
      after.length !== before + 1 && `${after.length - before} highlights made, not one`,
      first && !made.picked.replace(/\s+/g, ' ').includes(String(first.quote).replace(/\s+/g, ' ').trim().slice(0, 20)) && `saved “${first.quote}” for words picked “${made.picked}”`,
      !marks.seen && 'no mark is drawn in sight', ...marks.out
    ]
  }, { scope })

  // 6. Zoomed in, the mark is drawn again on the same words.
  await step('6. zoomed in by ⌘+, every highlight in sight still sits on its words', async () => {
    await h.locator(SCROLL).hover({ position: { x: 40, y: 200 } })
    await h.keyboard.press('Meta+Equal'); await wait(250); await h.keyboard.press('Meta+Equal'); await wait(1300)
    const marks = await marksOffWords()
    await shot('marks-zoomed')
    await h.keyboard.press('Meta+Digit0'); await wait(900)
    const back = await marksOffWords()
    return [!marks.seen && 'zoomed in, no mark in sight', ...marks.out, ...back.out.map((one) => `back at fit: ${one}`)]
  }, { scope, side: false })

  // 7. Across a page break: the end of one page and the start of the next in sight, picked in one drag.
  await step('7. words dragged from the foot of page 1 onto page 2 pick words from both pages', async () => {
    const b = await h.locator(SCROLL).boundingBox()
    const gap = await h.evaluate(() => { const two = document.querySelector('.pdf-reader .pdf-page[data-page="2"]'); return two ? Math.round(two.getBoundingClientRect().top) : null })
    if (gap === null) return ['no page 2 laid out']
    await h.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await h.mouse.wheel(0, gap - (b.y + b.height / 2)); await wait(1200)
    await waitFor(() => h.evaluate(() => [1, 2].every((n) => document.querySelector(`.pdf-reader .pdf-page[data-page="${n}"] .textLayer span`))), 6000)
    const ends = await h.evaluate((s) => {
      const view = document.querySelector(s).getBoundingClientRect()
      const runs = (n) => [...document.querySelectorAll(`.pdf-reader .pdf-page[data-page="${n}"] .textLayer span`)].filter((one) => !one.querySelector('span') && one.textContent.trim().length > 2).map((one) => ({ words: one.textContent, r: one.getBoundingClientRect() })).filter(({ r }) => r.width > 6 && r.top > view.top && r.bottom < view.bottom)
      const one = runs(1).sort((a, b) => b.r.bottom - a.r.bottom)[0], two = runs(2).sort((a, b) => a.r.top - b.r.top)[0]
      return one && two ? { from: { x: one.r.left + 2, y: (one.r.top + one.r.bottom) / 2, words: one.words }, to: { x: two.r.right - 2, y: (two.r.top + two.r.bottom) / 2, words: two.words } } : null
    }, SCROLL)
    if (!ends) return ['the foot of page 1 and the head of page 2 are not both in sight with words']
    await h.mouse.move(ends.from.x, ends.from.y); await h.mouse.down()
    await h.mouse.move(ends.to.x, ends.to.y, { steps: 14 }); await h.mouse.up(); await wait(400)
    const picked = await h.evaluate(() => getSelection().toString().replace(/\s+/g, ' '))
    await shot('across-pages')
    const a = ends.from.words.replace(/\s+/g, ' ').trim().slice(0, 8), z = ends.to.words.replace(/\s+/g, ' ').trim().slice(0, 8)
    await h.mouse.click(b.x + 8, b.y + b.height / 2); await wait(200)
    return [!(picked.includes(a) && picked.includes(z)) && `picked “${picked.slice(0, 80)}…”, which lacks “${a}” (p. 1) or “${z}” (p. 2)`]
  }, { scope })

  // 8. A note on a highlight: “Keep as a gem” on its right-click, then "Why keep this?" answered.
  const markAt = (id) => h.evaluate((id) => { const one = document.querySelector(`.pdf-reader .pdf-mark[data-mark=${JSON.stringify(id)}]`); if (!one) return null; one.scrollIntoView({ block: 'center' }); const r = one.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }, id)
  const toMark = async (one) => { if (!(await markAt(one.id))) await goToPage(one.page); await wait(500); return markAt(one.id) }
  await step('8. a note added to a highlight (“Keep as a gem”, then “Why keep this?”) is kept on its gem', async () => {
    if (!first) return ['no highlight from step 5 to write on']
    const at = await toMark(first)
    if (!at) return [`the highlight “${first.quote}” is not drawn on p. ${first.page}`]
    await h.mouse.click(at.x, at.y, { button: 'right' }); await wait(450)
    await menuRow(/^Keep as a gem/).click({ timeout: 3000 }); await wait(900)
    const asked = await waitFor(() => h.evaluate(() => document.activeElement?.classList.contains('pdf-why-field') ?? false), 3000)
    if (asked) { await type('Breaking the reader, a note on this line'); await h.keyboard.press('Enter'); await wait(800) }
    const now = (await highlights(src)).find((one) => one.id === first.id)
    const notes = now?.gemId ? ((await v('glosses', now.gemId).catch(() => [])) ?? []).map((one) => one.body) : []
    return [
      !asked && '“Why keep this?” did not come up, focused, after “Keep as a gem”',
      !now?.gemId && 'the highlight has no gem after “Keep as a gem”',
      asked && !notes.some((one) => String(one).includes('Breaking the reader')) && `the note is not on the gem (it holds ${JSON.stringify(notes).slice(0, 120)})`
    ]
  }, { scope })

  // 9. Removed, then taken back: Undo on the notice, or ⌘Z (the owner's rule: every act that changes something, ⌘Z restores).
  await step('9. a highlight removed from its right-click comes back with “Undo” or ⌘Z', async () => {
    const made = await highlight()
    const all = await highlights(src)
    const one = all.find((m) => made.picked.includes(String(m.quote ?? '').slice(0, 12))) ?? all.at(-1)
    const at = one && (await toMark(one))
    if (!at) return ['no highlight drawn to remove']
    await h.mouse.click(at.x, at.y, { button: 'right' }); await wait(450)
    await menuRow(/^Remove highlight/).click({ timeout: 3000 }); await wait(800)
    const gone = !(await highlights(src)).some((m) => m.id === one.id) && !(await markAt(one.id))
    const said = await toastSaid()
    const undo = undoInToast()
    let how = 'Undo on the notice'
    if (await undo.count()) await undo.click()
    else { how = '⌘Z'; await h.locator(SCROLL).hover({ position: { x: 30, y: 200 } }); await h.keyboard.press('Meta+z') }
    await wait(1000)
    const back = (await highlights(src)).some((m) => m.quote === one.quote && m.page === one.page)
    await shot('highlight-taken-back')
    return [!gone && '“Remove highlight” left it on the page', !back && `after “Remove highlight” (the notice said “${said}”), ${how} did not bring it back`]
  }, { scope })

  // 10. The highlights list (Details), and a jump from it to a highlight on another page.
  await step('10. Details lists every highlight; pressing one goes to its page and lights it', async () => {
    const all = await highlights(src)
    if (!all.length) return ['no highlight to list']
    await tool('Details'); await waitFor(() => shown('.read-details'), 3000)
    const rows = await h.locator('.read-details .read-details-mark').count()
    const target = all[0]
    await h.locator(SCROLL).hover({ position: { x: 30, y: 200 } })
    await h.keyboard.press('Shift+G'); await wait(900)
    const row = h.locator('.read-details .read-details-mark').filter({ hasText: String(target.quote).slice(0, 18) }).first()
    if (!(await row.count())) return [`the list (${rows} rows) has no row for “${target.quote}”`]
    await row.click(); await wait(1200)
    const jumped = await h.evaluate(() => ({ page: document.querySelector('.pdf-reader-page-field')?.value, lit: document.querySelector('.pdf-reader .pdf-mark.is-flash')?.closest('.pdf-page')?.dataset.page ?? null }))
    await shot('details-jump')
    await tool('Details'); await wait(500)
    return [
      rows !== all.length && `Details lists ${rows} highlights, the book holds ${all.length}`,
      String(jumped.page) !== String(target.page) && `the row went to p. ${jumped.page}, the highlight is on p. ${target.page}`,
      jumped.lit !== String(target.page) && 'no highlight lit where it landed'
    ]
  }, { scope })

  // 11. Mid-selection, off to a note by ⌘K, and ⌘[ back: the reader is where it was, nothing picked left floating.
  await step('11. words half picked, a note opened by ⌘K, then ⌘[: the book is back at the same page and place', async () => {
    const note = ((await v('items', 'article').catch(() => [])) ?? []).find((one) => /^[\p{L} ]{6,}$/u.test(one.title ?? ''))
    if (!note) return ['no plain-named note to go to']
    const run = await wordsInSight(8)
    if (run) await pickWords(run)
    const f0 = await field(), t0 = await scrollTop()
    await cmdk(note.title.split(' ').slice(0, 3).join(' '))
    const away = await waitFor(async () => !(await shown('.pdf-reader .pdf-page')), 5000)
    await h.keyboard.press('Meta+BracketLeft')
    const back = await waitFor(() => shown('.pdf-reader .pdf-page'), 10000)
    await wait(1200)
    const f1 = await field(), t1 = await scrollTop()
    await wait(1500)
    const t2 = await scrollTop()
    return [
      !away && `⌘K “${note.title}” never left the book`,
      !back && '⌘[ did not bring the book back',
      back && f1 !== f0 && `back on p. ${f1}, it was p. ${f0}`,
      back && Math.abs(t1 - t0) > 60 && `back ${Math.abs(t1 - t0)}px from where it was`,
      back && Math.abs(t2 - t1) > 4 && `then it moved again by ${t2 - t1}px a moment later`
    ]
  }, { scope })

  // 12. The window narrow, then wide: the bar's tools stay inside it, the marks on their words, the same page.
  for (const [w, hh] of [[900, 700], [1680, 1000]]) {
    await step(`12. the window ${w}x${hh}: the reader's tools sit inside its bar, the marks on their words, the same page`, async () => {
      const f0 = await field()
      await c.size(w, hh); await wait(1200)
      const tools = await h.evaluate(() => {
        const bar = document.querySelector('.pdf-reader .pdf-reader-bar')?.getBoundingClientRect()
        if (!bar) return ['no bar']
        return [...document.querySelectorAll('.pdf-reader .pdf-reader-bar button')].filter((one) => one.checkVisibility() && one.getBoundingClientRect().width > 0)
          .filter((one) => { const r = one.getBoundingClientRect(); return r.left < bar.left - 1 || r.right > bar.right + 1 || r.top < bar.top - 1 || r.bottom > bar.bottom + 1 }).map((one) => one.getAttribute('aria-label') ?? one.textContent.trim())
      })
      const marks = await marksOffWords()
      const f1 = await field()
      await shot(`window-${w}`)
      return [tools.length && `tools outside the bar: ${tools.join(', ')}`, ...marks.out, f1 !== f0 && `the reader moved from p. ${f0} to p. ${f1}`]
    }, { scope })
  }
  await c.size(WIDE.width, WIDE.height); await wait(900)

  // 13. Dark: the pages still drawn, the marks on their words.
  await step('13. dark: every page in sight drawn, every highlight on its words', async () => {
    await c.look('dark'); await wait(900)
    if (first) await toMark(first)
    await wait(600)
    const blank = await blankInSight(), marks = await marksOffWords()
    await shot('dark')
    await c.look('light'); await wait(500)
    return [blank.length && `blank in the dark: ${blank.join(', ')}`, ...marks.out]
  }, { scope })

  // 14. Left and opened again from the shelf: the highlights are where they were left.
  await step('14. the book left and opened again from Books: every highlight still on its words', async () => {
    await cmdk('Books')
    await waitFor(() => shown('[data-reading-page]'), 6000)
    const cover = h.locator(`[data-reading-book=${q(src)}]`).first()
    if (!(await cover.count())) {
      await h.locator('[data-reading-page]').locator('xpath=ancestor::section[1]').locator('[data-list-search]').first().click()
      await h.keyboard.press('Meta+a'); await type(String(title).split(/\s+/).slice(0, 2).join(' ')); await wait(700)
    }
    // Pressed again, an open book's cover puts its panel away: pressed only while its panel is not up.
    if (!(await shown(`[data-reading-panel=${q(src)}]`))) await h.locator(`[data-reading-book=${q(src)}]`).first().click()
    await waitFor(() => shown('[data-reading-panel]'), 4000)
    await h.locator('[data-reading-read]').first().click()
    if (!(await waitFor(() => shown('.pdf-reader .pdf-page'), 15000))) return ['the book did not open again']
    const all = await highlights(src)
    const out = []
    for (const one of all.slice(0, 3)) {
      if (!(await toMark(one))) { out.push(`“${one.quote}” is not drawn on p. ${one.page}`); continue }
      await wait(400)
      out.push(...(await marksOffWords()).out)
    }
    await shot('reopened')
    return [!all.length && 'the book holds no highlight after reopening', ...new Set(out)]
  }, { scope })
}

// ===================================================================== pages-lists
async function partLists() {
  const LIST = '[data-page="articles"]'
  const rowSel = (id) => `${LIST} button[data-row][data-id=${q(id)}]`
  const writing = async () => {
    const row = h.locator('aside button[data-side-row][aria-label="Writing"]').first()
    if (await row.count()) await row.click(); else await h.locator('nav, aside').getByText('Writing', { exact: true }).first().click()
    await waitFor(() => onPage('articles'), 5000); await wait(500)
    const pages = h.locator('[data-folder-kinds] [role="tab"]', { hasText: /^Pages/ }).first()
    if (await pages.count()) { await pages.click().catch(() => {}); await wait(500) }
  }
  /** A row brought into sight in a long list drawn as it scrolls, as a person scrolls to it (at most 40 screens). */
  const reveal = async (sel) => {
    for (let i = 0; i < 40 && !(await count(sel)); i++) {
      await h.evaluate((LIST) => { let one = document.querySelector(`${LIST} button[data-row]`)?.parentElement; while (one && !(one.scrollHeight > one.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(one).overflowY))) one = one.parentElement; if (one) one.scrollTop += one.clientHeight * 0.8 }, LIST)
      await wait(80)
    }
    const one = h.locator(sel).first()
    if (await one.count()) await one.scrollIntoViewIfNeeded().catch(() => {})
    return one
  }
  const listCount = () => h.evaluate((LIST) => { const one = document.querySelector(`${LIST} [data-list-count]`); return one ? { n: Number(one.getAttribute('data-list-count')), said: one.textContent.trim() } : null }, LIST)
  const filed = async () => (await v('folders:of', 'nuggets').catch(() => ({}))) ?? {}
  const titleOf = async (id) => ((await v('item', id).catch(() => null)) ?? {}).title ?? null
  const newPage = async (words) => {
    await writing()
    await h.getByRole('button', { name: /^New( page)?$/ }).last().click(); await wait(900)
    if (words.length > 60) await h.keyboard.insertText(words); else await type(words)
    await h.keyboard.press('Enter'); await wait(500)
    return h.evaluate(() => [...document.querySelectorAll('[data-open]')].find((one) => one.checkVisibility() && one.querySelector('.tiptap'))?.getAttribute('data-open') ?? null)
  }
  // The Haligtree look, picked from the book menu as a person picks it, where the book is set to Notes first (folders.mjs).
  if ((await v('settings')).sidebarLook === 'notes') {
    await h.locator('aside button:has([data-sidebar-book-name])').first().click(); await wait(400)
    await h.locator('[data-look-pick="haligtree"]').click(); await wait(900)
  }
  const PLAIN = 'Break list plain page'
  const LONG = `Longname ${'abcdefghij'.repeat(30)}`.slice(0, 300)
  const MIXED = 'Emoji 😀👍🏽👨‍👩‍👧 and עברית מילים and العربية كلمات mixed'
  const ids = {}
  await step('1. three pages made with Writing’s “New”: a plain name, 300 letters, emoji with Hebrew and Arabic words; each keeps its name', async () => {
    ids.plain = await newPage(PLAIN)
    ids.long = await newPage(LONG)
    ids.mixed = await newPage(MIXED)
    const names = { plain: await titleOf(ids.plain), long: await titleOf(ids.long), mixed: await titleOf(ids.mixed) }
    return [
      new Set(Object.values(ids)).size !== 3 && `three pages were not made: ${JSON.stringify(ids)}`,
      names.plain !== PLAIN && `the plain page is named “${names.plain}”`,
      names.long !== LONG && `the long name was kept as ${names.long?.length ?? 0} letters (“${String(names.long).slice(0, 30)}…”)`,
      names.mixed !== MIXED && `the mixed name was kept as “${names.mixed}”`
    ]
  })
  await step('2. “Writing” pressed in the sidebar from the page just made shows Writing’s list; the 300-letter name stays on its row, cut with “…”; the emoji and Hebrew name shows whole', async () => {
    // The last page made is still open: the sidebar's “Writing” must bring the list back (it did nothing, 18 Dec).
    await writing()
    if (!(await waitFor(() => shown(`${LIST} button[data-row]`), 3000))) return ['“Writing” pressed in the sidebar with one of its pages open did not show Writing’s list']
    const long = await reveal(rowSel(ids.long))
    const mixed = await reveal(rowSel(ids.mixed))
    const plain = await reveal(rowSel(ids.plain))
    if (!(await long.count()) || !(await mixed.count()) || !(await plain.count())) return ['a new page is not in Writing’s list']
    const read = (id) => h.evaluate((sel) => {
      const row = document.querySelector(sel)
      const words = row?.querySelector('[data-title]') ?? [...(row?.querySelectorAll('span') ?? [])].sort((a, b) => b.textContent.length - a.textContent.length)[0]
      const st = words && getComputedStyle(words)
      return row && words ? { tall: Math.round(row.getBoundingClientRect().height), cut: words.scrollWidth > words.clientWidth + 1, dots: st.textOverflow === 'ellipsis' || /…$/.test(words.textContent), clamp: st.webkitLineClamp, right: Math.round(words.getBoundingClientRect().right - row.getBoundingClientRect().right), text: row.textContent } : null
    }, rowSel(id))
    const [a, b, p] = [await read(ids.long), await read(ids.mixed), await read(ids.plain)]
    await shot('long-names')
    return [
      !a || !p ? 'a row could not be read' : a.tall > p.tall * 1.6 && `the 300-letter row is ${a.tall}px tall beside ${p.tall}px`,
      a && a.right > 1 && `the 300-letter name runs ${a.right}px past its row`,
      a && a.cut && !a.dots && 'the 300-letter name is cut off with no “…”',
      b && !(b.text.includes('😀') && b.text.includes('עברית') && b.text.includes('العربية')) && `the mixed name shows as “${b.text.slice(0, 60)}”`
    ]
  })

  // 3. A folder by ⌃⌘N, as a power user makes one, named in place.
  let folder = null
  await step('3. ⌃⌘N on Writing makes a folder, named in place, that shows in the sidebar under Writing', async () => {
    // ⌃⌘N with rows picked puts them in a new folder (items-view.tsx); with none picked, the row lit at rest included, it
    // makes an empty folder named in place. Nothing is picked here, and the pointer rests on the page's top edge.
    if (!(await shown(`${LIST} button[data-row]`))) await writing()
    const b = await h.locator(LIST).first().boundingBox()
    await h.mouse.move(b.x + b.width / 2, b.y + 6)
    await h.keyboard.press('Control+Meta+n')
    const byKey = await waitFor(() => shown('input[data-folder-name]'), 2500)
    if (!byKey) {
      await h.mouse.click(b.x + b.width / 2, b.y + b.height - 40, { button: 'right' }); await wait(400)
      await h.locator('[role="menu"] [role="menuitem"]').filter({ hasText: /^New folder/ }).first().click({ timeout: 2000 }).catch(() => {})
      await waitFor(() => shown('input[data-folder-name]'), 2500)
    }
    await h.locator('input[data-folder-name]').first().fill('Break folder'); await h.keyboard.press('Enter'); await wait(800)
    folder = ((await v('folders')) ?? []).find((one) => one.name === 'Break folder') ?? null
    const side = folder && (await waitFor(() => shown(`aside [data-side-folder=${q(folder.id)}]`), 3000))
    return [!byKey && '⌃⌘N did nothing (the folder was made from the list’s right-click instead)', !folder && 'no folder “Break folder” was made', folder && !side && 'the folder is not in the sidebar']
  })
  if (!folder) return
  const folderRow = `aside [data-side-folder=${q(folder.id)}]`
  /** A row carried from `from` to the middle of `to` by the real mouse, filmed; let go and filmed again. */
  const carry = async (from, to, { hold = 450 } = {}) => {
    const row = h.locator(from).first(); await row.scrollIntoViewIfNeeded().catch(() => {})
    const a = await row.boundingBox(), t = await h.locator(to).first().boundingBox()
    if (!a || !t) throw new Error(`not both in sight: ${from} ${!!a}, ${to} ${!!t}`)
    const grab = { x: a.x + Math.min(40, a.width / 2), y: a.y + a.height / 2 }
    const dx = t.x + t.width / 2 - grab.x, dy = t.y + t.height / 2 - grab.y
    const seen = await dragSeen(h, from, [[dx * 0.2, dy * 0.2 + 12], [dx * 0.6, dy * 0.6], [dx, dy]], { up: false, hold })
    if (SHOTS) await shot(`carry-mid-${to.slice(0, 30)}`)
    const landed = await letGoSeen(h, grab, to)
    return { seen, landed }
  }
  const drawn = (seen) => [
    !seen.left && 'no card showed under the hand',
    seen.left && seen.born > 30 && `the card was born ${seen.born}px from the pointer`,
    seen.left && seen.jump > 40 && `the card jumped ${seen.jump}px in one frame (${seen.worst})`
  ]
  const folderSays = () => h.evaluate((sel) => { const row = document.querySelector(sel); const n = [...(row?.querySelectorAll('span') ?? [])].map((one) => one.textContent.trim()).filter((one) => /^[\d,]+$/.test(one)).at(-1); return n ? Number(n.replace(/,/g, '')) : 0 }, folderRow)

  await step('4. a page dragged from the list onto the folder in the sidebar: the card stays on the hand, settles on the folder, and the page shows only inside it', async () => {
    await writing()
    await reveal(rowSel(ids.plain))
    const { seen, landed } = await carry(rowSel(ids.plain), folderRow)
    await wait(700)
    const inside = (await filed())[ids.plain] === folder.id
    const stillLoose = await count(rowSel(ids.plain))
    // In the sidebar's tree a press folds a folder open in place; ⌘-click opens its own page (side-folder-section.tsx
    // `foldsOnClick`, since 10 Dec), as folders.mjs opens one.
    await h.locator(folderRow).first().click({ modifiers: ['Meta'] }); await wait(1200)
    const onFolder = await waitFor(() => shown(`[data-page="folders"] button[data-row][data-id=${q(ids.plain)}]`), 3000)
    const listed = await h.evaluate(() => Number(document.querySelector('[data-page="folders"] [data-list-count]')?.getAttribute('data-list-count') ?? NaN))
    const side = await folderSays()
    await shot('in-folder')
    return [
      ...drawn(seen),
      !inside && 'let go on the folder, the page is not in it',
      landed.back > 12 && `let go, the card headed back ${landed.back}px toward where it was picked up (${landed.ys.slice(0, 120)})`,
      !landed.settled && `let go, the card never settled on the folder (last at ${landed.last}, folder ${JSON.stringify(landed.place)})`,
      stillLoose && 'it still shows in Writing’s loose list too',
      !onFolder && 'the folder’s page does not list it',
      onFolder && side !== listed && `the sidebar says the folder holds ${side}, its page lists ${listed}`
    ]
  })

  await step('5. dragged from the folder’s page onto Writing in the sidebar: it leaves the folder and is back in Writing’s list', async () => {
    const writingRow = 'aside button[data-side-row][aria-label="Writing"]'
    const { seen, landed } = await carry(`[data-page="folders"] button[data-row][data-id=${q(ids.plain)}]`, writingRow)
    await wait(700)
    const out = (await filed())[ids.plain] !== folder.id
    await writing()
    const back = await (await reveal(rowSel(ids.plain))).count()
    return [...drawn(seen), !out && 'let go on Writing, it is still in the folder', !landed.settled && 'the card never settled on Writing', !back && 'it is not back in Writing’s list']
  })

  await step('6. a page dragged onto the Bin goes in, the notice offers “Undo”, and “Undo” puts it back in the list', async () => {
    await writing()
    await reveal(rowSel(ids.mixed))
    const { seen, landed } = await carry(rowSel(ids.mixed), '[data-bin-drop]', { hold: 700 })
    await wait(900)
    const gone = !(await count(rowSel(ids.mixed)))
    const binned = ((await v('bin:list').catch(() => [])) ?? []).some((one) => one.id === ids.mixed)
    const said = await toastSaid()
    const undo = undoInToast()
    const offered = (await undo.count()) > 0
    if (offered) await undo.click()
    await wait(1200)
    const back = await (await reveal(rowSel(ids.mixed))).count()
    return [...drawn(seen), !landed.settled && 'the card never settled on the Bin', !gone && 'let go on the Bin, the page still stands in the list', !binned && 'the Bin does not hold it', !offered && `the notice offers no “Undo” (it said “${said}”)`, offered && !back && '“Undo” did not put it back in the list']
  })

  await step('7. keys pressed while a page is carried (F2, letters, Return, then Esc): Esc puts it back where it was, nothing is renamed or typed anywhere', async () => {
    await writing()
    const row = await reveal(rowSel(ids.long))
    const place = () => h.evaluate((sel) => { const rows = [...document.querySelectorAll(`[data-page="articles"] button[data-row][data-id]`)]; const one = document.querySelector(sel); return one ? { at: rows.indexOf(one), top: Math.round(one.getBoundingClientRect().top) } : null }, rowSel(ids.long))
    const was = await place(), named = await titleOf(ids.long), plainName = await titleOf(ids.plain)
    if (!(await row.count()) || !was) return ['the long page is not in the list']
    const seen = await dragSeen(h, rowSel(ids.long), [[10, 40], [20, 120]], { up: false })
    await h.keyboard.press('F2'); await type('zz'); await h.keyboard.press('Enter'); await wait(200)
    await shot('keys-mid-drag')
    await h.keyboard.press('Escape'); await wait(300)
    const cardLeft = await h.evaluate(() => [...document.querySelectorAll('[data-carried-card], [data-drag-card], [data-split-card], .mf-drag-picture')].filter((one) => one.getBoundingClientRect().width && Number(getComputedStyle(one).opacity) > 0.05).length)
    await h.mouse.up(); await wait(700)
    const now = await place()
    return [
      ...drawn(seen),
      cardLeft && 'after Esc a carried card is still on screen',
      !now && `after Esc and letting go Writing’s list is gone (${await h.evaluate(() => document.querySelector('[data-open]')?.getAttribute('data-open') ? 'a page opened under the card' : 'not on screen')})`,
      now && now.at !== was.at && `after Esc and letting go it stands at row ${now.at}, it was at row ${was.at}`,
      (await titleOf(ids.long)) !== named && 'its name changed while it was carried',
      (await titleOf(ids.plain)) !== plainName && 'another page’s name changed'
    ]
  })

  await step('8. ⌘A picks every page in the list, ⌫ moves them all to the Bin, ⌘Z brings every one back', async () => {
    await writing()
    const before = await listCount()
    const row = await reveal(rowSel(ids.plain))
    await row.click({ modifiers: ['Meta'] }); await wait(300)
    await h.keyboard.press('Meta+a'); await wait(500)
    const picked = await listCount()
    await h.keyboard.press('Backspace'); await wait(900)
    const ask = h.locator('[role="alertdialog"], [role="dialog"]').filter({ hasText: /Bin/ }).first()
    if (await ask.count()) { await ask.locator('button').filter({ hasText: /Bin|Move|Delete/ }).last().click().catch(() => {}); await wait(900) }
    const after = await listCount()
    const rowsLeft = await count(`${LIST} button[data-row][data-id]`)
    await shot('all-binned')
    await h.keyboard.press('Meta+z'); await wait(1500)
    const back = await listCount()
    await h.keyboard.press('Escape'); await wait(300)
    return [
      !(picked && /selected/.test(picked.said) && picked.said.replace(/,/g, '').startsWith(String(before?.n))) && `⌘A says “${picked?.said}”, the list holds ${before?.n}`,
      rowsLeft > 0 && `${rowsLeft} rows still stand after ⌫`,
      !(after?.n === 0 || rowsLeft === 0) && `after ⌫ the list says ${after?.said}`,
      back?.n !== before?.n && `⌘Z brought the list back to ${back?.n}, it held ${before?.n}`
    ]
  })

  await step('9. two pages picked and right-clicked: the menu acts on both, saying 2', async () => {
    await writing()
    for (const id of [ids.plain, ids.long]) { const row = await reveal(rowSel(id)); await row.click({ modifiers: ['Meta'] }); await wait(200) }
    await h.locator(rowSel(ids.plain)).first().click({ button: 'right' }); await wait(450)
    const lines = await h.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((one) => one.textContent.trim()))
    await shot('several-menu')
    await putAway()
    await h.keyboard.press('Escape'); await wait(300)
    const said = await listCount()
    return [!lines.some((one) => /\b2\b/.test(one)) && `no line says 2: ${lines.slice(0, 8).join(' | ')}`, /selected/.test(said?.said ?? '') && 'Esc did not let the picked pages go']
  })

  await step('10. every order in Display’s Sort: A to Z puts the names in order, Newest and Oldest start from opposite ends', async () => {
    await writing()
    const names = () => h.evaluate((LIST) => [...document.querySelectorAll(`${LIST} button[data-row][data-id]`)].filter((one) => one.getBoundingClientRect().height).slice(0, 8).map((one) => (one.querySelector('[data-title]') ?? one).textContent.trim()), LIST)
    // An order with two ways (Newest and Oldest) is one row in Sort by; the arrow on the chosen row turns it round (display.tsx `SortList`).
    const pickSort = async (label) => {
      await h.mouse.move(400, 300)
      await h.keyboard.press('f'); await wait(500)
      const panel = h.locator('[data-slot="popover-content"], [data-slot="sheet-content"]').last()
      const turn = panel.locator(`[data-sort-turn][aria-label=${q(`Sort ${label}`)}]`)
      if (await turn.count()) await turn.first().click({ timeout: 2500 })
      else await panel.getByRole('menuitemradio').filter({ hasText: label }).first().click({ timeout: 2500 })
      await wait(500); await h.keyboard.press('Escape'); await wait(700)
    }
    const out = []
    await pickSort('A to Z')
    const az = await names()
    const sorted = [...az].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }))
    if (JSON.stringify(az) !== JSON.stringify(sorted)) out.push(`A to Z reads ${JSON.stringify(az.map((one) => one.slice(0, 14)))}`)
    await pickSort('Newest'); const newest = (await names())[0]
    await pickSort('Oldest'); const oldest = (await names())[0]
    if (!newest || newest === oldest) out.push(`Newest and Oldest both start with “${String(newest).slice(0, 30)}”`)
    await shot('sorted-oldest')
    await pickSort('Newest')
    return out
  })

  await step('11. every “View as” in Display (keys 1 to 4 while it is open): the pressed one is lit and the rows change shape', async () => {
    await writing()
    await h.mouse.move(400, 300)
    const shape = () => h.evaluate((LIST) => { const r = document.querySelector(`${LIST} button[data-row][data-id]`)?.getBoundingClientRect(); return r ? `${Math.round(r.width)}x${Math.round(r.height)}` : 'none' }, LIST)
    const lit = () => h.evaluate(() => [...document.querySelectorAll('[data-slot="popover-content"] button[aria-pressed], [data-slot="sheet-content"] button[aria-pressed]')].findIndex((one) => one.getAttribute('aria-pressed') === 'true'))
    await h.keyboard.press('f'); await wait(500)
    const start = await lit()
    const seen = []
    for (const key of ['1', '2', '3', '4']) {
      await h.keyboard.press(key); await wait(700)
      seen.push({ key, lit: await lit(), shape: await shape() })
      await shot(`view-${key}`)
    }
    if (start >= 0) { await h.keyboard.press(String(start + 1)); await wait(500) }
    await h.keyboard.press('Escape'); await wait(500)
    const shapes = new Set(seen.map((one) => one.shape))
    return [start < 0 && '“f” did not open Display with its View as row', seen.some((one) => one.lit !== Number(one.key) - 1) && `the lit view did not follow the key: ${JSON.stringify(seen)}`, shapes.size < 2 && `the rows kept one shape through every view: ${[...shapes]}`]
  })

  await step('12. Gems: a gem’s right-click “Keep in folder…” with a new name makes a Gems folder; the gem shows only inside it, its count matching', async () => {
    await cmdk('Gems')
    await waitFor(() => onPage('nuggets'), 5000)
    const gemRow = h.locator('[data-page="nuggets"] button[data-row][data-id]').first()
    const gem = await gemRow.getAttribute('data-id', { timeout: 4000 })
    await gemRow.click({ button: 'right' }); await wait(400)
    await h.getByRole('menuitem', { name: /Keep in folder/ }).first().click(); await wait(500)
    await type('Break gems folder'); await wait(300); await h.keyboard.press('Enter'); await wait(1000)
    const made = ((await v('folders')) ?? []).find((one) => one.name === 'Break gems folder')
    const inside = made && (await filed())[gem] === made.id
    const loose = await count(`[data-page="nuggets"] button[data-row][data-id=${q(gem)}]`)
    const door = made && h.locator(`[data-page="nuggets"] [data-folder-open=${q(made.id)}], aside [data-side-folder=${q(made.id)}], aside [data-folder-open=${q(made.id)}]`).first()
    let listed = null
    // A folder in the sidebar's tree folds on a press and opens its page on ⌘-click; a folder row on the page opens on a press.
    if (door && (await door.count())) { const inTree = await door.evaluate((one) => one.hasAttribute('data-side-folder')); await door.click(inTree ? { modifiers: ['Meta'] } : {}); await wait(1200); listed = await h.evaluate((gem) => ({ there: !!document.querySelector(`[data-page] button[data-row][data-id=${JSON.stringify(gem)}]`), n: Number(document.querySelector('[data-page="folders"] [data-list-count], [data-page="nuggets"] [data-list-count]')?.getAttribute('data-list-count') ?? NaN) }), gem) }
    await shot('gems-folder')
    return [!made && 'no Gems folder was made', made && made.side !== 'gems' && `the folder was made on ${made.side}`, !inside && 'the gem is not in the new folder', loose && 'the gem still shows among the loose gems', !(door && (await door.count().catch(() => 0)) >= 0) && 'no way to the new folder on Gems', listed && !listed.there && 'opened, the folder does not list the gem', listed && listed.n !== 1 && `opened, the folder counts ${listed.n}, it holds 1`]
  })

  for (const [look, w, hh] of [['light', 900, 700], ['dark', WIDE.width, WIDE.height]]) {
    await step(`13. Writing’s list ${look} at ${w}x${hh}: nothing on other words, nothing sideways, the long name still cut with “…”`, async () => {
      await c.size(w, hh); await c.look(look); await wait(700)
      await writing()
      await reveal(rowSel(ids.long))
      await shot(`list-${look}-${w}`)
      const cut = await h.evaluate((sel) => { const row = document.querySelector(sel); const words = row?.querySelector('[data-title]'); return words ? Math.round(words.getBoundingClientRect().right - row.getBoundingClientRect().right) : null }, rowSel(ids.long))
      return [cut !== null && cut > 1 && `the 300-letter name runs ${cut}px past its row`]
    })
  }
  await c.look('light'); await c.size(WIDE.width, WIDE.height)
}

// ===================================================================== pages-home
async function partHome() {
  const HOME = '[data-page="home"]'
  const home = async () => {
    const row = h.locator('[data-side-row][aria-label="Home"]:visible, [data-ribbon-place="home"]:visible').first()
    if (await row.count()) await row.click(); else await cmdk('Home')
    await waitFor(() => onPage('home'), 5000); await wait(900)
  }
  /** The element Home scrolls in. */
  const scroller = () => h.evaluate((HOME) => {
    const page = [...document.querySelectorAll(HOME)].find((one) => one.checkVisibility())
    const all = [page, ...(page?.querySelectorAll('*') ?? [])].filter((one) => one && one.scrollHeight > one.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(one).overflowY))
    all.sort((a, b) => b.clientHeight - a.clientHeight)
    if (all[0]) all[0].setAttribute('data-break-scroll', '')
    return !!all[0]
  }, HOME)
  const homeTop = () => h.evaluate(() => Math.round(document.querySelector('[data-break-scroll]')?.scrollTop ?? -1))
  /** Cards and shelves on Home: any two side by side (neither inside the other) that cover each other where they are seen. */
  const overlaps = (sel) => h.evaluate((sel) => {
    const seen = (el) => { let r = el.getBoundingClientRect(); for (let e = el.parentElement; e && e !== document.documentElement; e = e.parentElement) { const st = getComputedStyle(e); if (st.overflowX !== 'visible' || st.overflowY !== 'visible') { const c = e.getBoundingClientRect(); r = { left: Math.max(r.left, c.left), top: Math.max(r.top, c.top), right: Math.min(r.right, c.right), bottom: Math.min(r.bottom, c.bottom) } } } return r }
    const all = [...document.querySelectorAll(sel)].filter((one) => one.checkVisibility({ opacityProperty: true })).map((one) => ({ one, r: seen(one) })).filter(({ r }) => r.right - r.left > 8 && r.bottom - r.top > 8 && r.bottom > 0 && r.top < innerHeight).slice(0, 160)
    const hits = []
    for (let i = 0; i < all.length && hits.length < 4; i++) for (let j = i + 1; j < all.length && hits.length < 4; j++) {
      const a = all[i], b = all[j]
      if (a.one.contains(b.one) || b.one.contains(a.one)) continue
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), hh = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      if (w > 4 && hh > 4) hits.push(`“${a.one.textContent.trim().slice(0, 20)}” over “${b.one.textContent.trim().slice(0, 20)}” (${Math.round(w)}x${Math.round(hh)}px)`)
    }
    return hits
  }, sel)
  const CARDS = `${HOME} :is(section, [data-drag-open])`
  /** Words cut with "…" or a clip while the room beside them would hold the rest. */
  const cutThatFits = (scope) => h.evaluate((scope) => {
    const out = []
    for (const el of [...document.querySelectorAll(`${scope} *`)].filter((one) => one.childElementCount === 0 && one.textContent.trim().length > 2 && one.checkVisibility()).slice(0, 1500)) {
      const lost = el.scrollWidth - el.clientWidth
      if (lost <= 1 || getComputedStyle(el).overflowX === 'visible') continue
      const r = el.getBoundingClientRect()
      if (r.bottom < 0 || r.top > innerHeight) continue
      const parent = el.parentElement, pr = parent.getBoundingClientRect(), ps = getComputedStyle(parent)
      const used = [...parent.children].reduce((sum, one) => sum + one.getBoundingClientRect().width, 0)
      const free = pr.width - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight) - used - (parseFloat(ps.columnGap) || 0) * Math.max(0, parent.children.length - 1)
      if (ps.display.includes('flex') && ps.flexDirection.startsWith('row') && free >= lost + 2) out.push(`“${el.textContent.trim().slice(0, 30)}” is cut by ${Math.round(lost)}px with ${Math.round(free)}px free beside it`)
    }
    return out.slice(0, 4)
  }, scope)
  const sign = () => h.evaluate((HOME) => JSON.stringify([
    [...document.querySelectorAll('[data-page]')].filter((one) => one.checkVisibility()).map((one) => one.getAttribute('data-page')).join(),
    [...document.querySelectorAll('[role="dialog"], [role="menu"], [role="listbox"], [data-over-page], [role="status"], [data-toast]')].filter((one) => one.checkVisibility()).length,
    [...document.querySelectorAll(`${HOME} [aria-expanded], ${HOME} [aria-pressed], ${HOME} [aria-selected], ${HOME} [aria-checked]`)].map((one) => `${one.getAttribute('aria-expanded')}${one.getAttribute('aria-pressed')}${one.getAttribute('aria-selected')}${one.getAttribute('aria-checked')}`).join(''),
    document.querySelector(HOME)?.textContent.length ?? 0,
    document.activeElement?.matches('input, textarea, [contenteditable="true"]') ? 'typing' : ''
  ]), HOME).catch(() => 'gone')

  await step('1. Home from the sidebar, scrolled top to foot by the wheel: no card over another, no words cut where they would fit', async () => {
    await home()
    await scroller()
    const b = await h.locator(HOME).first().boundingBox()
    await h.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    const out = new Set()
    let last = -1
    for (let i = 0; i < 40; i++) {
      for (const one of await overlaps(CARDS)) out.add(one)
      for (const one of await cutThatFits(HOME)) out.add(one)
      const top = await homeTop()
      if (top === last) break
      last = top
      if (i === 3) await shot('home-scrolled')
      await h.mouse.wheel(0, 500); await wait(260)
    }
    await shot('home-foot')
    for (let i = 0; i < 40 && (await homeTop()) > 0; i++) { await h.mouse.wheel(0, -1500); await wait(60) }
    await wait(500)
    return [...out]
  }, { scope: HOME })

  await step('2. each of Home’s chips, pressed: it alone is lit and the shelves change to it', async () => {
    const chips = h.locator(`${HOME} button[aria-selected]`)
    const n = Math.min(await chips.count(), 8)
    const out = []
    for (let i = 0; i < n; i++) {
      const was = await sign()
      await chips.nth(i).click(); await wait(600)
      const lit = await chips.evaluateAll((all) => all.map((one) => one.getAttribute('aria-selected') === 'true'))
      if (!lit[i] || lit.filter(Boolean).length !== 1) out.push(`chip ${i + 1} pressed, lit: ${JSON.stringify(lit)}`)
      if (i > 0 && (await sign()) === was) out.push(`chip ${i + 1} changed nothing on the page`)
      out.push(...(await overlaps(CARDS)))
    }
    if (n) { await chips.nth(0).click(); await wait(500) }
    return [!n && 'Home has no chips to press', ...new Set(out)]
  }, { scope: HOME })

  // 3. Every button on Home, pressed once as a person tries each: something they can see happens, and coming back Home
  // finds it where it was, at once and still two seconds later (the owner: "a second later, glitches to the top").
  const LEAVES = /browser|iPhone|Read it to me|Record|Dictate|Import|Export|Save a copy|default app|Bin|Delete|Remove|Archive|Start fresh|Quit|Print|Share|Send|Look Up|Transcribe/i
  await home(); await scroller()
  const buttons = await h.evaluate(([HOME, leaves]) => {
    const re = new RegExp(leaves, 'i')
    const out = []
    for (const one of document.querySelectorAll(`${HOME} :is(button, [role="button"])`)) {
      if (!one.checkVisibility() || one.closest('aside, [role="tablist"], [data-tab]') || one.hasAttribute('aria-selected')) continue
      const label = (one.getAttribute('aria-label') || one.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)
      if (!label || re.test(label) || out.some((o) => o.label === label)) continue
      one.setAttribute('data-break-button', String(out.length))
      out.push({ label, n: out.length })
    }
    return out.slice(0, 18)
  }, [HOME, LEAVES.source])
  console.log(`NOTE  Home's buttons to press: ${buttons.map((one) => one.label).join(' | ')}`)
  for (const one of buttons) {
    await step(`3. Home’s “${one.label}”, pressed: something you can see happens, and back on Home the page is where it was, and stays`, async () => {
      if (!(await onPage('home'))) await home()
      await scroller()
      const target = h.locator(`[data-break-button="${one.n}"]`).first()
      if (!(await target.count())) return [] // drawn again since: it was pressed by its new self on an earlier row
      await target.scrollIntoViewIfNeeded().catch(() => {}); await wait(250)
      const top0 = await homeTop(), was = await sign()
      await target.click({ timeout: 3000 }); await wait(700)
      const changed = (await sign()) !== was
      const left = !(await onPage('home'))
      if (changed) await shot(`pressed-${one.label}`)
      await putAway()
      if (!(await onPage('home'))) { await h.keyboard.press('Meta+BracketLeft'); await waitFor(() => onPage('home'), 4000) }
      if (!(await onPage('home'))) await home()
      await wait(400)
      await scroller()
      const top1 = await homeTop(); await wait(2000); const top2 = await homeTop()
      return [
        !changed && 'nothing on screen changed',
        left && Math.abs(top1 - top0) > 4 && `back on Home it stands at ${top1}px, it was at ${top0}px`,
        Math.abs(top2 - top1) > 4 && `two seconds later Home moved from ${top1} to ${top2}px`,
        ...(await overlaps(CARDS))
      ]
    }, { scope: HOME })
  }

  await step('4. every fold on Home opened and closed: each opens, closes again, and no card covers another', async () => {
    await home()
    const folds = h.locator(`${HOME} [aria-expanded]:not([role="tab"])`)
    const n = Math.min(await folds.count(), 8)
    const out = []
    for (let i = 0; i < n; i++) {
      const one = folds.nth(i)
      if (!(await one.isVisible().catch(() => false))) continue
      const was = await one.getAttribute('aria-expanded')
      await one.click().catch(() => {}); await wait(500)
      const now = await one.getAttribute('aria-expanded').catch(() => was)
      if (now === was) out.push(`fold ${i + 1} (“${(await one.textContent().catch(() => '')).trim().slice(0, 20)}”) did not open or close`)
      out.push(...(await overlaps(CARDS)))
      await putAway()
      if ((await one.getAttribute('aria-expanded').catch(() => was)) !== was) { await one.click().catch(() => {}); await wait(500) }
      if ((await one.getAttribute('aria-expanded').catch(() => was)) !== was) out.push(`fold ${i + 1} did not close again`)
    }
    return [...new Set(out)]
  }, { scope: HOME })

  for (const [look, w, hh] of [['light', 900, 700], ['dark', WIDE.width, WIDE.height], ['dark', 900, 700]]) {
    await step(`5. Home ${look} at ${w}x${hh}, top to foot: no card over another, nothing cut where it would fit, nothing sideways`, async () => {
      await c.size(w, hh); await c.look(look); await wait(800)
      await home(); await scroller()
      const b = await h.locator(HOME).first().boundingBox()
      await h.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      const out = new Set()
      for (let i = 0, last = -1; i < 30; i++) {
        for (const one of await overlaps(CARDS)) out.add(one)
        for (const one of await cutThatFits(HOME)) out.add(one)
        const top = await homeTop(); if (top === last) break; last = top
        await h.mouse.wheel(0, 600); await wait(250)
      }
      await shot(`home-${look}-${w}`)
      for (let i = 0; i < 30 && (await homeTop()) > 0; i++) { await h.mouse.wheel(0, -1500); await wait(60) }
      return [...out]
    }, { scope: HOME })
  }
  await c.look('light'); await c.size(WIDE.width, WIDE.height)

  // 6. The Feed.
  const FEED = '[data-page="feed"]'
  await step('6. the Feed by ⌘K, scrolled to its end: posts never cover each other and it says it has ended', async () => {
    await cmdk('Feed')
    if (!(await waitFor(() => shown(`${FEED} [data-feed]`), 6000))) return ['⌘K "Feed" did not open the Feed']
    const b = await h.locator(FEED).first().boundingBox()
    await h.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    const out = new Set()
    for (let i = 0; i < 80 && !(await h.evaluate(() => { const end = document.querySelector('[data-feed-end]')?.getBoundingClientRect(); return !!end && end.top < innerHeight - 20 }).catch(() => false)); i++) {
      if (i % 3 === 0) for (const one of await overlaps(`${FEED} [data-feed-post]`)) out.add(one)
      await h.mouse.wheel(0, 700); await wait(200)
    }
    const end = await h.locator('[data-feed-end]').innerText().catch(() => '')
    await shot('feed-end')
    for (let i = 0; i < 60; i++) { await h.mouse.wheel(0, -2500); await wait(40) }
    await wait(500)
    return [!/That's all for today/.test(end) && `the Feed's foot says “${end.slice(0, 60)}”`, ...out]
  }, { scope: FEED })

  /** Back to the Feed's own list: out of a post's page (its ← , as Esc does) and back from anywhere a button went. */
  const feedList = async () => {
    if (!(await onPage('feed'))) { await h.keyboard.press('Meta+BracketLeft'); await waitFor(() => onPage('feed'), 4000) }
    if (!(await onPage('feed'))) await cmdk('Feed')
    for (let i = 0; i < 3 && (await shown('[data-feed-thread]')); i++) { await h.locator('[data-feed-back]').first().click({ timeout: 2000 }).catch(() => {}); await wait(500) }
  }
  // The buttons under a post (its action row: “Add a thought”, “Say it again”, Like, “Read later”, “More”), each
  // pressed once on the same post, found again by its id after every press: a press that opens the post's own page
  // (its date, a reply) is followed back to the list first, so the next button is pressed where a person sees it.
  await step('7. each button on a post, pressed once: each does something you can see; “Add a thought” keeps the words under the post', async () => {
    const first = h.locator(`${FEED} [data-feed-post="nugget"]`).first()
    if (!(await first.count())) return ['no gem post in the Feed']
    const id = await first.getAttribute('data-feed-id')
    const post = () => h.locator(`${FEED} [data-feed-post][data-feed-id=${q(id)}]`).first()
    const buttons = () => post().locator('[data-feed-actions] button')
    await post().scrollIntoViewIfNeeded()
    const labels = await buttons().evaluateAll((all) => all.filter((one) => one.checkVisibility()).map((one) => (one.getAttribute('aria-label') || one.textContent).replace(/\s+/g, ' ').trim()).filter(Boolean))
    const out = []
    for (const label of [...new Set(labels)].filter((one) => !LEAVES.test(one)).slice(0, 8)) {
      await feedList()
      const button = post().locator(`[data-feed-actions] button[aria-label=${q(label)}]`).or(buttons().filter({ hasText: label })).first()
      if (!(await button.count())) { out.push(`“${label}” is gone from the post after the buttons before it`); continue }
      await button.scrollIntoViewIfNeeded().catch(() => {})
      // What a person sees change: the window's layers and pages, or the post itself (a like filled, “Read later” kept).
      const look = async () => `${await sign()}${await post().evaluate((el) => el.outerHTML.replace(/\s(style|data-state|data-fluid-hover-active|aria-describedby)="[^"]*"/g, '')).catch(() => 'gone')}`
      const was = await look()
      await button.click({ timeout: 2000 })
      await wait(600)
      const writing = await h.evaluate(() => document.activeElement?.matches('input, textarea, [contenteditable="true"]') ?? false)
      if (/Add a thought/i.test(label)) {
        if (!writing) out.push('“Add a thought” left nowhere to type')
        else {
          await type('Break the feed reply'); await h.keyboard.press('Enter'); await wait(1200)
          await feedList()
          if (!(await post().locator('[data-feed-hanging]').innerText().catch(() => '')).includes('Break the feed reply')) out.push('“Add a thought” took the words, but they do not hang under the post')
        }
      } else if ((await look()) === was) out.push(`“${label}” changed nothing on screen`)
      await putAway()
      if (await h.evaluate(() => document.activeElement?.matches('input, textarea, [contenteditable="true"]') ?? false)) { await h.keyboard.press('Escape'); await wait(200) }
    }
    await feedList()
    return [!labels.length && 'the post has no buttons', ...out]
  }, { scope: FEED })

  await step('8. a quote opened from the Feed and ⌘[ back: the Feed is where it was, at once and two seconds later', async () => {
    await feedList()
    const quote = h.locator('[data-feed-quote]').nth(1)
    if (!(await quote.count())) return ['no quote in the Feed']
    await quote.scrollIntoViewIfNeeded()
    // Where a person sees the quote's post: its top under the Feed's top edge, found again by its id. Not the list's
    // scrollTop: the line that explains a post's buttons shows on the Feed's first visit only (feed-view.tsx, explain),
    // so back on the Feed the list above the quote was 45px shorter and its scrollTop 45px less, the quote where it was
    // (18 Dec: "back at 1,294px, it was at 1,339px", same 45px both rounds).
    const id = await quote.evaluate((el) => el.closest('[data-feed-id]')?.getAttribute('data-feed-id') ?? '')
    const top = () => h.evaluate((id) => { const page = document.querySelector('[data-page="feed"]'); let one = page?.querySelector('[data-feed]'); while (one && !(one.scrollHeight > one.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(one).overflowY))) one = one.parentElement; const post = page?.querySelector(`[data-feed-id="${CSS.escape(id)}"]`); return one && post ? Math.round(post.getBoundingClientRect().top - one.getBoundingClientRect().top) : -9999 }, id)
    // Where it stands once the scroll has come to rest, at most 3 s.
    let t0 = await top()
    for (let i = 0, last = null; i < 30 && t0 !== last; i++) { last = t0; await wait(100); t0 = await top() }
    await quote.click({ position: { x: 40, y: 16 } }); await wait(1200)
    const left = !(await onPage('feed'))
    await h.keyboard.press('Meta+BracketLeft'); await waitFor(() => onPage('feed'), 5000); await wait(500)
    const t1 = await top(); await wait(2000); const t2 = await top()
    return [!left && 'pressing the quote did not open it', Math.abs(t1 - t0) > 4 && `back on the Feed the quote's post stands ${t1}px under the top, it stood ${t0}px`, Math.abs(t2 - t1) > 4 && `two seconds later it moved from ${t1} to ${t2}px`]
  }, { scope: FEED })
}

// ===================================================================== pages-search
async function partSearch() {
  const input = () => h.locator(`${SEARCH} input`).first()
  const open = async () => { if (!(await shown(SEARCH))) { await h.keyboard.press('Meta+k'); await input().waitFor({ timeout: 3000 }) } }
  const results = () => h.evaluate((S) => [...document.querySelectorAll(`${S} button[data-row][data-drag-open]`)].filter((one) => one.checkVisibility()).map((one) => ({ key: one.getAttribute('data-drag-open'), words: one.textContent.replace(/\s+/g, ' ').trim() })), SEARCH)
  const rows = () => h.evaluate((S) => [...document.querySelectorAll(`${S} button`)].filter((one) => one.checkVisibility() && (one.hasAttribute('data-row') || one.querySelector('[data-action-label]'))).map((one) => one.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)), SEARCH)
  const lit = () => h.evaluate((S) => { const all = [...document.querySelectorAll(`${S} [data-search-at]`)]; const one = all[0]; if (!one) return { n: 0 }; const r = one.getBoundingClientRect(); let box = one.parentElement; while (box && !(box.scrollHeight > box.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement; const b = (box ?? document.querySelector(S)).getBoundingClientRect(); return { n: all.length, words: one.textContent.trim().slice(0, 40), inSight: r.top >= b.top - 1 && r.bottom <= b.bottom + 1, first: [...document.querySelectorAll(`${S} button`)].filter((x) => x.checkVisibility() && (x.hasAttribute('data-row') || x.querySelector('[data-action-label]')))[0] === one } }, SEARCH)
  const clear = async () => { await input().click(); await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await wait(500) }
  const notes = ((await v('items', 'article').catch(() => [])) ?? []).filter((one) => /^[\p{L} ,'-]{8,}$/u.test(one.title ?? ''))
  const target = notes.find((one) => one.title.split(/\s+/).some((w) => w.length >= 6)) ?? notes[0]
  const word = target ? target.title.split(/\s+/).sort((a, b) => b.length - a.length)[0].replace(/[^\p{L}]/gu, '') : 'Rome'
  console.log(`NOTE  the search walk types “${word}”, from “${target?.title}”`)
  const scope = `${SEARCH}`

  let emptyRows = []
  await step(`1. ⌘K and “${word}” typed fast: the first result holds the word typed`, async () => {
    await home()
    await open()
    emptyRows = await rows()
    await h.keyboard.type(word, { delay: 0 })
    await waitFor(async () => (await results()).length > 0, 4000)
    const found = await results()
    await shot('typed-fast')
    return [!found.length && `nothing found for “${word}”, a word in “${target?.title}”`, found.length && !found[0].words.toLowerCase().includes(word.toLowerCase()) && `the first result is “${found[0].words.slice(0, 60)}”, without “${word}”`]
  }, { scope, layers: false })

  await step('2. ⌫ to empty: the field is empty and the list is what an empty search shows', async () => {
    for (let i = 0; i < word.length; i++) await h.keyboard.press('Backspace')
    await wait(700)
    const value = await input().inputValue()
    const now = await rows()
    return [value !== '' && `the field still holds “${value}”`, JSON.stringify(now.slice(0, 4)) !== JSON.stringify(emptyRows.slice(0, 4)) && `emptied, it lists ${JSON.stringify(now.slice(0, 4))}, opened it listed ${JSON.stringify(emptyRows.slice(0, 4))}`]
  }, { scope, layers: false })

  await step('3. 2,000 letters pasted in: the field takes them, the search box keeps its size inside the window', async () => {
    const long = Array.from({ length: 400 }, (_, i) => ['lorem', 'quiet', 'Rome', 'zebra', 'xyzzy'][i % 5]).join(' ').slice(0, 2000)
    const size0 = await h.locator(SEARCH).first().boundingBox()
    await input().click()
    await paste(h, long); await wait(1200)
    const value = await input().inputValue()
    const size1 = await h.locator(SEARCH).first().boundingBox()
    await shot('pasted-2000')
    await clear()
    return [value.length < 2000 && `the field holds ${value.length} of the 2,000 letters`, size1 && (size1.x < 0 || size1.x + size1.width > (await h.evaluate(() => innerWidth)) + 1) && 'the search box runs past the window', size0 && size1 && Math.abs(size1.width - size0.width) > 2 && `the box changed width from ${Math.round(size0.width)} to ${Math.round(size1.width)}px`]
  }, { scope, layers: false })

  for (const words of ['Ελληνικά', 'עברית', 'العربية', '日本語', '한국어', 'हिन्दी', '😀👍🏽']) {
    await step(`4. “${words}” typed: the field shows it as typed, and no result says “undefined” or runs onto another`, async () => {
      await clear()
      await h.keyboard.type(words, { delay: 30 }); await wait(900)
      const value = await input().inputValue()
      const found = await results()
      return [value !== words && `the field holds “${value}”`, found.some((one) => /undefined|NaN|\[object/.test(one.words)) && `a result reads “${found.find((one) => /undefined|NaN|\[object/.test(one.words)).words.slice(0, 50)}”`]
    }, { scope, layers: false })
  }

  await step('5. the arrows walked past the end and past the start: one row lit at a time, always in sight', async () => {
    await clear()
    await h.keyboard.type(word, { delay: 0 }); await waitFor(async () => (await results()).length > 0, 4000)
    const n = (await rows()).length
    for (let i = 0; i < n + 5; i++) { await h.keyboard.press('ArrowDown'); await wait(30) }
    await wait(300)
    const end = await lit()
    await shot('arrows-end')
    for (let i = 0; i < n + 8; i++) { await h.keyboard.press('ArrowUp'); await wait(30) }
    await wait(300)
    const start = await lit()
    return [end.n !== 1 && `past the end, ${end.n} rows are lit`, end.n === 1 && !end.inSight && `past the end, the lit row “${end.words}” is out of sight`, start.n > 1 && `past the start, ${start.n} rows are lit`, start.n === 1 && !start.inSight && `past the start, the lit row “${start.words}” is out of sight`]
  }, { scope, layers: false })

  await step('6. Enter on the first result opens it, and the search box goes away', async () => {
    await clear()
    await h.keyboard.type(word, { delay: 0 }); await waitFor(async () => (await results()).length > 0, 4000)
    const first = (await results())[0]
    if (!first) return ['nothing to open']
    for (let i = 0; i < 12 && (await h.evaluate((S) => document.querySelector(`${S} [data-search-at]`)?.getAttribute('data-drag-open') ?? null, SEARCH)) !== first.key; i++) { await h.keyboard.press('ArrowDown'); await wait(40) }
    await h.keyboard.press('Enter'); await wait(1500)
    const [type, id] = first.key.split(':')
    const opened = await h.evaluate(([id, words]) => !!document.querySelector(`[data-open=${JSON.stringify(id)}]`) || document.body.innerText.includes(words), [id, first.words.split(' ').slice(0, 3).join(' ')])
    await shot('opened-result')
    return [await shown(SEARCH) && 'the search box is still up', !opened && `the ${type} “${first.words.slice(0, 40)}” did not open`]
  })

  await step('7. Esc pressed while the search is still finding: it closes, and nothing comes back a moment later', async () => {
    await open()
    await h.keyboard.type('zebra crossing quietly', { delay: 0 })
    await h.keyboard.press('Escape'); await wait(500)
    const at = await shown(SEARCH)
    await wait(1500)
    return [at && 'Esc left the search box up', await shown(SEARCH) && 'the search box came back after Esc']
  })

  await step('8. ⌘K with a right-click menu open: the menu goes, the search comes, one layer at a time', async () => {
    await putAway()
    await h.locator('aside [data-side-row]').first().click({ button: 'right' }); await wait(450)
    const menu = (await count('[role="menu"]')) > 0
    await h.keyboard.press('Meta+k'); await wait(700)
    const up = await shown(SEARCH)
    const menus = await h.evaluate(() => [...document.querySelectorAll('[role="menu"]')].filter((one) => one.checkVisibility()).length)
    await shot('cmdk-over-menu')
    await putAway()
    return [!menu && 'the sidebar row gave no menu to start from', !up && '⌘K with a menu open did not open the search', menus && `${menus} menu(s) still open under the search`]
  })

  await step('9. ⌘K pressed twice: one search box at most, and Esc leaves nothing behind', async () => {
    await h.keyboard.press('Meta+k'); await wait(300); await h.keyboard.press('Meta+k'); await wait(700)
    const boxes = await h.evaluate((S) => [...document.querySelectorAll(S)].filter((one) => one.checkVisibility()).length, SEARCH)
    const focused = boxes ? await h.evaluate((S) => !!document.activeElement?.closest(S), SEARCH) : true
    await putAway()
    const dim = await h.evaluate(() => [...document.querySelectorAll('body *')].some((one) => { const s = getComputedStyle(one); const r = one.getBoundingClientRect(); return s.position === 'fixed' && r.width >= innerWidth - 2 && r.height >= innerHeight - 2 && /rgba\(0, 0, 0, 0\.[1-9]/.test(s.backgroundColor) && one.checkVisibility() }))
    return [boxes > 1 && `${boxes} search boxes are up`, !focused && 'the search box is up but its field has no keys', dim && 'a dimmed layer is left over the window']
  })

  for (const [look, w, hh] of [['dark', 900, 700]]) {
    await step(`10. ⌘K ${look} at ${w}x${hh} with “${word}” typed: the box sits inside the window and the first result still holds the word`, async () => {
      await c.size(w, hh); await c.look(look); await wait(700)
      await open(); await h.keyboard.type(word, { delay: 0 }); await waitFor(async () => (await results()).length > 0, 4000)
      const b = await h.locator(SEARCH).first().boundingBox()
      const found = await results()
      await shot(`search-${look}-${w}`)
      await putAway()
      return [b && (b.x < 0 || b.y < 0 || b.x + b.width > w + 1 || b.y + b.height > hh + 1) && `the box stands at ${JSON.stringify(b)} in a ${w}x${hh} window`, !found[0]?.words.toLowerCase().includes(word.toLowerCase()) && 'the first result lacks the word']
    }, { scope })
  }
  await c.look('light'); await c.size(WIDE.width, WIDE.height)

  async function home() { const row = h.locator('[data-side-row][aria-label="Home"]:visible').first(); if (await row.count()) await row.click(); await wait(700) }
}

// ===================================================================== pages-capture
async function partCapture() {
  const ED = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
  const boxText = () => box.evaluate((ED) => document.querySelector(ED)?.textContent ?? '', ED).catch(() => '')
  const boxDoc = () => box.evaluate((ED) => { const ed = document.querySelector(ED)?.editor; const kinds = []; ed?.state.doc.descendants((n) => void kinds.push(n.type.name)); return { kinds, text: ed?.state.doc.textContent ?? '' } }, ED).catch(() => ({ kinds: [], text: '' }))
  const boxStopped = () => box.evaluate(() => document.querySelector('[data-broken]')?.textContent?.slice(0, 200) ?? '').catch(() => 'the box is gone')
  const up = async () => { await c.boxUp(); await box.waitForSelector(ED, { state: 'visible', timeout: 5000 }); await box.click(ED); await box.keyboard.press('Meta+ArrowDown'); await wait(150) }
  /** The box's own checks after each step: it still runs, no page error in either window, it says what it holds. */
  const boxStep = (label, run) => step(label, async () => {
    const problems = [...((await run()) ?? [])]
    const broke = await boxStopped(); if (broke) problems.push(`the box stopped: ${broke}`)
    if (problems.filter(Boolean).length) await boxShot(`fail-${label}`)
    return problems
  }, { scope: 'aside', layers: false, side: false })

  await boxStep('1. quick capture brought up, words typed: the box is up and holds them', async () => {
    await up()
    await box.keyboard.type('Break the box words', { delay: 15 }); await wait(400)
    const shownNow = (await c.boxShown()).shown
    await boxShot('typed')
    return [!shownNow && 'the box is not up', !(await boxText()).includes('Break the box words') && `the box holds “${await boxText()}”`]
  })

  await boxStep('2. junk pasted (control letters, a script, 1,500 odd letters) is taken as words and runs nothing; ⌘Z takes the paste back', async () => {
    const before = await boxText()
    const junk = `\u0000\u0007<script>window.__pwned=1</script> zw​‍ ${'𝕏'.repeat(40)} ${Array.from({ length: 1500 }, (_, i) => String.fromCharCode(33 + ((i * 7919) % 90))).join('')}`
    await paste(box, { 'text/plain': junk, 'text/html': '<b>bold junk</b><script>window.__pwned=1</script><img src=x onerror="window.__pwned=1">' }, ED); await wait(900)
    const pwned = await box.evaluate(() => window.__pwned ?? null)
    const after = await boxText()
    await boxShot('junk')
    await box.keyboard.press('Meta+z'); await wait(600)
    const undone = await boxText()
    return [pwned && 'the pasted script ran', after.length <= before.length && 'the paste put nothing in the box', !after.includes('Break the box words') && 'the paste lost the words typed first', undone.replace(/\s+/g, '') !== before.replace(/\s+/g, '') && `⌘Z left “${undone.slice(0, 60)}…” where “${before}” was`]
  })

  await boxStep('3. a "/" command in the box: the menu lists commands, and “/Quote” makes a quote', async () => {
    await box.click(ED); await box.keyboard.press('Meta+ArrowDown'); await box.keyboard.press('Enter')
    await box.keyboard.type('/', { delay: 20 }); await wait(500)
    const listed = await box.evaluate(() => [...document.querySelectorAll('.tiptap-slash-menu .tiptap-slash-menu-title')].filter((one) => one.checkVisibility()).length).catch(() => 0)
    await boxShot('slash-menu')
    await box.keyboard.type('Quote', { delay: 20 }); await wait(400); await box.keyboard.press('Enter'); await wait(500)
    await box.keyboard.type('Quoted in the box', { delay: 10 }); await wait(400)
    const doc = await boxDoc()
    const kind = await box.evaluate(() => document.querySelector('[data-kind-chips] [aria-pressed="true"], [data-kind-chips] [aria-checked="true"], [data-kind-chips] [data-state="on"]')?.textContent?.trim() ?? '').catch(() => '')
    return [listed < 3 && `"/" listed ${listed} commands`, !(doc.kinds.includes('blockquote') || /quote/i.test(kind)) && `“/Quote” made neither a quote block nor a quote (blocks: ${[...new Set(doc.kinds)].join(', ')}; kind: ${kind || 'none'})`]
  })

  await boxStep('4. the main window clicked into mid-word: the half word is still in the box when it comes back', async () => {
    await box.keyboard.press('Meta+ArrowDown'); await box.keyboard.press('Enter'); await box.keyboard.type('half-wri', { delay: 20 }); await wait(300)
    await c.mainUp(); await wait(900)
    const mainRuns = !(await stopped())
    await up()
    const now = await boxText()
    return [!mainRuns && 'the main window stopped', !now.includes('half-wri') && `back, the box holds “${now.slice(0, 80)}”`, !now.includes('Break the box words') && 'the first words are gone']
  })

  await boxStep('5. Esc with words in the box: it goes away, and brought up again it holds the same words', async () => {
    const had = await boxText()
    await c.boxAway(); await wait(500)
    const away = !(await c.boxShown()).shown
    await up()
    const now = await boxText()
    return [!away && 'Esc did not put the box away', now !== had && `brought back it holds “${now.slice(0, 60)}”, it held “${had.slice(0, 60)}”`]
  })

  await boxStep('6. ⌘W with words in the box: the box goes away, the app keeps running, and the words are there next time', async () => {
    const had = await boxText()
    // ⌘W is the menu bar's File › Close (app-menu.ts), a key the Mac hands its menu; a key pressed by the probe never
    // reaches a menu (it went to the page alone, and the box stayed: 18 Dec). So its row is pressed for the box's window,
    // as the Mac does for the window in front.
    await c.electron.evaluate(({ Menu, BrowserWindow }, url) => {
      const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL() === url)
      const find = (items) => { for (const one of items) { if (one.accelerator === 'CommandOrControl+W') return one; const found = one.submenu && find(one.submenu.items); if (found) return found } return null }
      find(Menu.getApplicationMenu()?.items ?? [])?.click(undefined, win)
    }, box.url())
    await waitFor(async () => !(await c.boxShown()).shown, 3000)
    const away = !(await c.boxShown()).shown
    const main = await h.evaluate(() => !!document.querySelector('[data-page]')).catch(() => false)
    await up()
    const now = await boxText()
    return [!away && '⌘W did not put the box away', !main && 'the main window is gone after ⌘W in the box', now !== had && `brought back it holds “${now.slice(0, 60)}”`]
  })

  await boxStep('7. dark: a picture pasted into the box shows as a picture, beside the words', async () => {
    await c.look('dark'); await wait(500)
    await box.click(ED); await box.keyboard.press('Meta+ArrowDown'); await box.keyboard.press('Enter')
    const bytes = [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))]
    await paste(box, { files: [{ name: 'Screenshot.jpg', type: 'image/jpeg', bytes }] }, ED)
    const pic = await waitFor(() => box.evaluate((ED) => { let src = ''; document.querySelector(ED)?.editor?.state.doc.descendants((n) => { if (n.type.name === 'image') src = String(n.attrs.src ?? '') }); return !!src }, ED), 8000)
    const drawn = await waitFor(() => box.evaluate((ED) => [...document.querySelectorAll(`${ED} img`)].some((img) => img.complete && img.naturalWidth > 0), ED), 5000)
    await boxShot('picture-dark')
    await c.look('light'); await wait(300)
    return [!pic && 'the pasted picture is not in the box', pic && !drawn && 'the picture is in the box but never drawn', !(await boxText()).includes('Break the box words') && 'the words are gone']
  })

  await boxStep('8. ⌘↵ sends it: kept in the Inbox with its words, and the box comes up fresh next time, no draft offered on Home', async () => {
    // ⌘↵ straight after the paste, the caret where the paste left it, as a person sends a note with a picture. Never a
    // click on the box's middle first: there it can land on the picture (its top edge stands at the box's middle) and pick
    // it. With that click, and ⌘↓ after it, the send was not seen twice on 18 Dec; why was never read.
    // What the box held as the keys went, so a send not seen says why: what was picked, what had the keys, any layer.
    const before = await box.evaluate((ED) => {
      const ed = document.querySelector(ED)?.editor
      const shown = (one) => one.checkVisibility() && one.getBoundingClientRect().width > 0
      const layers = [...document.querySelectorAll('[role=menu], [role=dialog], [role=alertdialog], .tiptap-suggestion-popup, [role=listbox], [cmdk-root]')].filter(shown).map((one) => one.getAttribute('role') || one.className.split(' ')[0])
      return `picked: ${ed?.state.selection.toJSON().type ?? 'none'}; keys on: ${document.activeElement?.closest('.ProseMirror') ? 'the words' : (document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName)}; layers: ${layers.join(', ') || 'none'}`
    }, ED).catch(() => 'the box could not be read')
    await box.keyboard.press('Meta+Enter')
    const kept = await waitFor(() => h.evaluate(() => window.api.captures.list().then((all) => all.some((one) => JSON.stringify(one.body ?? '').includes('Break the box words') || String(one.label ?? '').includes('Break the box words')))), 8000)
    // What the box said if it kept nothing (a notice such as “Not saved: …” brings the box back with the words).
    const said = kept ? '' : await box.evaluate(() => [...document.querySelectorAll('[role=status], [data-sonner-toast]')].map((one) => one.textContent?.trim()).filter(Boolean).join(' | ')).catch(() => '')
    await wait(800)
    await up()
    const fresh = !(await boxText()).trim()
    await c.boxAway()
    await c.mainUp()
    const row = h.locator('[data-side-row][aria-label="Home"]:visible').first(); if (await row.count()) await row.click()
    await wait(1200)
    const offered = await count('[data-resume="draft"]')
    await shot('after-send')
    return [!kept && `nothing with the words reached the Inbox (as ⌘↵ went, ${before}; the box said: ${said || 'nothing'})`,!fresh && `the box came up holding “${(await boxText()).slice(0, 60)}”`, offered && 'Home offers the sent words back as a draft']
  })
}

try {
  for (const part of ONLY) {
    PART = part
    const begun = Date.now()
    if (part === 'pages-reader') await partReader()
    else if (part === 'pages-lists') await partLists()
    else if (part === 'pages-home') await partHome()
    else if (part === 'pages-search') await partSearch()
    else if (part === 'pages-capture') await partCapture()
    else check(`a part called “${part}”`, false, 'parts: pages-reader, pages-lists, pages-home, pages-search, pages-capture')
    console.log(`NOTE  time: ${part} took ${Math.round((Date.now() - begun) / 1000)}s`)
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
