// Every screen a person can reach, read for the faults the owner kept finding first (26 Nov: "i hate the fact that i
// have to be the one to discover these bugs": the Decide pill under the traffic lights, its sentence cut off; page
// widths, popovers, banners). Nothing here is a hand list of pages that rots: the places are ⌘K's own "Go to …"
// commands, every page the main window can draw is read out of home.tsx (`view.id === '…'`), and inside each page
// every tab bar ([role=tablist]) and Settings' sections ([data-sections]) are walked as they are drawn. A page in
// home.tsx with no way in here fails as "not reached", so a new page is never skipped quietly.
//
// Each screen, at 1440x900, 900x700 and 560x400 (QA_SIZES), light and dark, is checked for:
//   a  lights    nothing pressable or written in the traffic lights' box (top-left 78x52) of a window with a hidden title bar
//   b  cut       no words cut off: a box narrower than its words with no "…", or words clipped by a box that hides overflow
//   c  edge      nothing within 12px of the window's edge (an overlay's card 12px from it), no control touching another
//   d  overlap   no two lines of words drawn over each other
//   e  hand      every pressable thing shows the hand
//   (a page's column and its parts' edges are qa/page-edges.mjs's alone: one rule for them, not two that disagree)
//   g  errors    no console errors while the screen was up
// It prints one FAIL line per fault (screen, the sizes and themes it showed in, the check, the element) and a table.
// QA_SHOTS=<dir> keeps a picture of every screen, size and theme, and every-screen.json with the faults.
// QA_PART=pages|tabs|modes|windows|popovers runs one group (each well under 5 minutes); QA_ONLY=<regex> picks screens.
//   qa/run-one.sh out-x every-screen SOLO_MAX=600 QA_SHOTS=/tmp/every-screen
//   qa/run-one.sh out-x every-screen QA_PART=tabs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.QA_SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const PARTS = (process.env.QA_PART ?? 'pages,tabs,modes,windows,popovers').split(',')
const ONLY = process.env.QA_ONLY ? new RegExp(process.env.QA_ONLY, 'i') : null
const SIZES = (process.env.QA_SIZES ?? '1440x900,900x700,560x400').split(',').map((one) => one.split('x').map(Number))
const STARTED = Date.now()
// Under solo's 600 s: a run that would go past it stops starting screens and says which it never reached.
const BUDGET = Number(process.env.QA_BUDGET ?? 560) * 1000
const HOME_SRC = readFileSync(new URL('../src/renderer/src/home.tsx', import.meta.url), 'utf8')

const c = await sandbox({ width: SIZES[0][0], height: SIZES[0][1] })
const { h, electron, page: box } = c
h.setDefaultTimeout(5000)
const wait = (ms, on = h) => on.waitForTimeout(ms)
const faults = new Map() // screen|check|element -> { screen, check, element, detail, where: Set }
const reached = []
const missed = []
const errorsOf = new Map() // page -> errors seen in it
const listen = (win) => {
  if (errorsOf.has(win)) return errorsOf.get(win)
  const list = []
  errorsOf.set(win, list)
  win.on('pageerror', (e) => list.push('PAGEERROR ' + e.message.slice(0, 200)))
  win.on('console', (m) => m.type() === 'error' && list.push(m.text().slice(0, 200)))
  return list
}
listen(h)
listen(box)
const fault = (screen, where, check, element, detail = '') => {
  const key = `${screen}|${check}|${element}`
  const one = faults.get(key) ?? { screen, check, element, detail, where: new Set() }
  one.where.add(where)
  faults.set(key, one)
}

/**
 * Everything wrong on the screen in front of one window, read in the page. `lights`: the window hides its title bar,
 * so its traffic lights sit over the page. `overlay`: only what is inside the menus, dialogs and popovers open now.
 */
const audit = (win, { lights, overlay, edges = true }) => win.evaluate(({ lights, overlay, edges }) => {
  const W = innerWidth
  const H = innerHeight
  const out = []
  const say = (check, el, detail = '') => out.push({ check, element: nameOf(el), detail })
  function nameOf(el) {
    if (!el || el.nodeType !== 1) return String(el)
    const bits = [el.tagName.toLowerCase()]
    const label = el.getAttribute('aria-label') || el.getAttribute('title')
    if (label) bits.push(`"${label.slice(0, 40)}"`)
    const data = [...el.attributes].map((a) => a.name).filter((n) => n.startsWith('data-') && !/^data-(state|slot|side|align|orientation|radix|fluid|tip|highlighted|disabled|value|selected|new-room)/.test(n)).slice(0, 2)
    if (data.length) bits.push(`[${data.join('][')}]`)
    if (!label) {
      const text = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
      if (text) bits.push(`'${text}'`)
    }
    const place = el.closest('[role=dialog][aria-label], [data-page]')
    if (place && place !== el) bits.push(`in ${place.getAttribute('aria-label') ?? place.dataset.page}`)
    return bits.join(' ')
  }
  const styles = new Map()
  const css = (el) => { let s = styles.get(el); if (!s) styles.set(el, (s = getComputedStyle(el))); return s }
  const seenCache = new Map()
  // Drawn: no ancestor hidden, faded out, held off (a page being left) or inert.
  const drawn = (el) => {
    if (!el || el.nodeType !== 1 || el === document.documentElement) return true
    if (seenCache.has(el)) return seenCache.get(el)
    const s = css(el)
    const own = !(s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05 || el.hasAttribute('inert') || el.hasAttribute('data-page-held') || (el.getAttribute('aria-hidden') === 'true' && el.tagName !== 'svg') || el.classList.contains('sr-only'))
    const ok = own && drawn(el.parentElement)
    seenCache.set(el, ok)
    return ok
  }
  const onScreen = (r) => r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H
  // Seen where it is drawn: nothing opaque over it (a dialog, a card, a picture). Read down the whole stack at that
  // point, not just the top: a clear strip laid over the page (the window's drag strip) hides nothing from the eye.
  const alpha = (color) => { const m = color.match(/rgba?\(([^)]+)\)/); if (!m) return 0; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? Number(p[3]) : 1 }
  const opaque = (n) => { const s = css(n); return alpha(s.backgroundColor) > 0.5 || s.backgroundImage !== 'none' || /^(IMG|CANVAS|VIDEO)$/.test(n.tagName) }
  const onTop = (el, r) => {
    const x = Math.min(W - 1, Math.max(0, r.left + r.width / 2))
    const y = Math.min(H - 1, Math.max(0, r.top + r.height / 2))
    for (const n of document.elementsFromPoint(x, y)) {
      if (n === el || el.contains(n) || n.contains(el)) return true
      if (opaque(n)) return false
    }
    return false
  }
  const OVERLAY = '[role=dialog], [role=alertdialog], [role=menu], [role=listbox], [data-slot=popover-content], .tiptap-suggestion-popup, [cmdk-dialog], [data-radix-popper-content-wrapper] > *'
  const overlays = [...document.querySelectorAll(OVERLAY)].filter((el) => drawn(el) && onScreen(el.getBoundingClientRect()))
  const tops = overlays.filter((el) => !overlays.some((other) => other !== el && other.contains(el)))
  if (overlay && !tops.length) return { out: [{ check: 'open', element: 'no menu, dialog or popover open', detail: '' }], overlays: 0 }
  const roots = overlay ? tops : [document.body]
  const inRoots = (el) => roots.some((root) => root.contains(el))

  // What of a box is really in sight: cut down by every box above it that hides or scrolls its overflow (a folded
  // part, a list scrolled under the sidebar's foot). Null when none of it shows.
  const seenRect = (el, r) => {
    let [l, t, rr, b] = [r.left, r.top, r.right, r.bottom]
    // From the box itself: a line's own box that cuts it (a name ending in "…") shows only its own width, so its laid
    // out words past that were read as words drawn over the next thing in the row.
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const s = css(n)
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
      const c = n.getBoundingClientRect()
      if (s.overflowX !== 'visible') (l = Math.max(l, c.left), rr = Math.min(rr, c.right))
      if (s.overflowY !== 'visible') (t = Math.max(t, c.top), b = Math.min(b, c.bottom))
      if (rr - l < 1 || b - t < 1) return null
    }
    return { left: l, top: t, right: rr, bottom: b, width: rr - l, height: b - t }
  }
  const PRESS = 'button, a[href], [role=button], [role=tab], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=switch], [role=checkbox], [role=radio], summary, select, label[for], [cmdk-item]'
  const controls = []
  for (const root of roots) for (const el of root.querySelectorAll(PRESS)) {
    if (el.matches(':disabled, [aria-disabled=true]') || el.closest('[contenteditable=true]')) continue
    const r = el.getBoundingClientRect()
    const seen = onScreen(r) && drawn(el) ? seenRect(el, r) : null
    if (!seen || !onTop(el, seen)) continue
    controls.push({ el, r: seen })
  }
  // Every line of words drawn: one rect per line of each text node.
  const lines = []
  for (const root of roots) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (!node.textContent.trim()) continue
      const el = node.parentElement
      if (!el || el.closest('script, style, noscript, svg') || !drawn(el)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) if (onScreen(r) && r.width > 2) { const seen = seenRect(el, r); if (seen) lines.push({ node, el, r: seen, raw: r }) }
    }
  }
  const scrolls = (el, axis) => { const s = css(el); return axis === 'x' ? /(auto|scroll)/.test(s.overflowX) : /(auto|scroll)/.test(s.overflowY) }
  // The first box above that scrolls on an axis, or null.
  const scrollerOf = (el, axis) => { for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) if (scrolls(n, axis) && (axis === 'x' ? n.scrollWidth > n.clientWidth + 1 : n.scrollHeight > n.clientHeight + 1)) return n; return null }

  // a: the traffic lights' box.
  if (lights) {
    const inLights = (r) => r.left < 78 && r.top < 52 && r.right > 1 && r.bottom > 1
    const said = new Set()
    for (const { el, r } of controls) if (inLights(r) && onTop(el, r)) (said.add(el), say('lights', el, `at ${Math.round(r.left)},${Math.round(r.top)}`))
    for (const { el, r } of lines) if (inLights(r) && !said.has(el) && !controls.some((one) => one.el.contains(el)) && onTop(el, r)) (said.add(el), say('lights', el, `words at ${Math.round(r.left)},${Math.round(r.top)}`))
    // The sidebar's list scrolls under a top edge of its own, below the lights at every size (the wide sidebar's
    // search row, the narrow rail's): a row scrolled up is cut there, never drawn beside the window's buttons.
    for (const list of document.querySelectorAll('aside[data-chrome] .overflow-y-auto')) {
      const top = list.getBoundingClientRect().top
      if (list.getClientRects().length && top < 52) say('lights', list, `the sidebar's list starts at ${Math.round(top)}, inside the lights' 52`)
    }
  }

  // A fade drawn over its end (a tab's name): either spelling of the mask, since one of them reads 'none' while the other
  // holds the fade, and a 'none' first hid the fade the eye sees.
  const masked = (s) => [s.maskImage, s.webkitMaskImage].some((v) => v && v !== 'none')
  // b: words cut off.
  const cutSaid = new Set()
  const owners = new Set(lines.map((one) => one.el))
  for (const el of owners) {
    const s = css(el)
    const clamp = s.webkitLineClamp && s.webkitLineClamp !== 'none'
    const faded = masked(s) || (el.parentElement && masked(css(el.parentElement)))
    if (faded) continue
    if (s.textOverflow !== 'ellipsis' && !clamp && /(hidden|clip)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) (cutSaid.add(el), say('cut', el, `${el.scrollWidth}px of words in ${el.clientWidth}px, no "…"`))
    else if (!clamp && /(hidden|clip)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 3 && el.clientHeight > 0 && !scrolls(el, 'y')) (cutSaid.add(el), say('cut', el, `${el.scrollHeight}px tall in ${el.clientHeight}px`))
  }
  for (const { el, raw: r } of lines) {
    if (cutSaid.has(el)) continue
    // A line's own box wearing the "…" cuts it by design: its text is laid out at full width, past the chip that holds
    // it, but what shows ends in the "…" (a calendar chip's name was called cut for that).
    const own = css(el)
    if (own.textOverflow === 'ellipsis' || (own.webkitLineClamp && own.webkitLineClamp !== 'none')) continue
    // Cut on purpose by a box above it (its "…", a clamp, a fade, or put wholly out of its box): never also "past the window".
    let meant = false
    for (let n = el.parentElement, from = el; n && n !== document.body; from = n, n = n.parentElement) {
      const s = css(n)
      const xs = scrolls(n, 'x')
      const ys = scrolls(n, 'y')
      if (xs && ys) break
      const clipX = !xs && /(hidden|clip)/.test(s.overflowX)
      const clipY = !ys && /(hidden|clip)/.test(s.overflowY)
      if (!clipX && !clipY) continue
      // Its own "…" (the box that wears text-overflow) cuts by design; a line clamp, or a fade drawn over the end (a mask), too.
      if (s.textOverflow === 'ellipsis' || (s.webkitLineClamp && s.webkitLineClamp !== 'none') || masked(s)) { meant = true; break }
      const b = n.getBoundingClientRect()
      const meets = r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom
      if (!meets) { meant = true; break } // wholly outside: put away on purpose (a rolled label, a folded part)
      const outX = clipX && (r.left < b.left - 2 || r.right > b.right + 2)
      const outY = clipY && (r.top < b.top - 3 || r.bottom > b.bottom + 3)
      if (outX || outY) { cutSaid.add(el); say('cut', el, `clipped ${outX ? 'sideways' : 'top or foot'} by ${nameOf(n)}`); break }
      if (xs || ys) break
    }
    // Past the window's own side, with nothing to scroll it into view.
    if (!meant && !cutSaid.has(el) && (r.right > W + 1 || r.left < -1) && !scrollerOf(el, 'x') && onTop(el, { left: Math.max(0, r.left), top: r.top, width: 1, height: r.height })) { cutSaid.add(el); say('cut', el, `runs past the window's ${r.left < 0 ? 'left' : 'right'} side`) }
  }

  // c: edges, and controls touching.
  const EDGE = 12
  if (overlay) {
    for (const el of tops) {
      const r = el.getBoundingClientRect()
      const gaps = [r.left, r.top, W - r.right, H - r.bottom].map(Math.round)
      if (Math.min(...gaps) < EDGE) say('edge', el, `card ${gaps.join('/')}px from the left/top/right/foot`)
    }
  } else if (edges) {
    // A window drawn to its content's size (quick capture, a sticky) has its card's edge as the window's: not read.
    const edgeSaid = new Set()
    const near = (el, r) => {
      const freeX = !scrollerOf(el, 'x')
      const freeY = !scrollerOf(el, 'y')
      const sides = []
      if (freeX && r.left < EDGE && r.right > 0) sides.push(`left ${Math.round(r.left)}`)
      if (freeX && r.right > W - EDGE && r.left < W) sides.push(`right ${Math.round(W - r.right)}`)
      if (freeY && r.top < EDGE && r.bottom > 0) sides.push(`top ${Math.round(r.top)}`)
      if (freeY && r.bottom > H - EDGE && r.top < H) sides.push(`foot ${Math.round(H - r.bottom)}`)
      return sides
    }
    for (const { el, r } of [...controls, ...lines]) {
      const owner = controls.find((one) => one.el !== el && one.el.contains(el))?.el ?? el
      if (edgeSaid.has(owner)) continue
      const sides = near(el, r)
      if (sides.length && onTop(el, r)) { edgeSaid.add(owner); say('edge', owner, `${sides.join(', ')}px from the window`) }
    }
  }
  // A grid's cells (a month's days, drawn edge to edge on hairlines) are one control set, as a tab bar's tabs are.
  const GROUP = '[role=grid], [role=tablist], [role=radiogroup], [role=group], [role=toolbar], [role=menu], [role=menubar], [role=listbox], [cmdk-list], [data-sections], [data-chips]'
  const touched = new Set()
  // A control the app floats over what scrolls under it on purpose ("New", the sidebar's "More below" ↓) is marked
  // data-floating by the app: it is meant to sit over rows, so it is never read as touching them.
  const list = controls.filter(({ el }) => !el.closest('[data-floating]')).slice(0, 500)
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i]
    const b = list[j]
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue
    const ga = a.el.closest(GROUP)
    if (ga && ga === b.el.closest(GROUP)) continue
    // A row's own disclosure (Finder's ▸), laid in the row's margin beside it on purpose: one thing, not two touching.
    if (a.el.parentElement === b.el.parentElement && (a.el.hasAttribute('aria-expanded') || b.el.hasAttribute('aria-expanded'))) continue
    const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
    const iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
    const pair = `${nameOf(a.el)}  +  ${nameOf(b.el)}`
    if (touched.has(pair)) continue
    if (ix > 1 && iy > 1) { touched.add(pair); out.push({ check: 'edge', element: pair, detail: `controls overlap by ${Math.round(ix)}x${Math.round(iy)}px` }) }
    else if (iy > Math.min(a.r.height, b.r.height) / 2 && ix > -2 && ix <= 1) { touched.add(pair); out.push({ check: 'edge', element: pair, detail: `controls touch (${Math.round(-ix)}px apart)` }) }
  }

  // d: words over words.
  const shown = lines.filter(({ el, r }) => onTop(el, r)).sort((p, q) => p.r.left - q.r.left)
  const overlapSaid = new Set()
  for (let i = 0; i < shown.length; i++) {
    const a = shown[i]
    for (let j = i + 1; j < shown.length && shown[j].r.left < a.r.right; j++) {
      const b = shown[j]
      // One element's own lines (a sticker's "Let’s" and "go →" either side of a <br>, set close on purpose) are one
      // block of words, as one text node's wrapped lines are.
      if (a.node === b.node || a.el === b.el) continue
      const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
      const iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
      if (ix <= 2 || iy <= 2) continue
      const small = Math.min(a.r.width * a.r.height, b.r.width * b.r.height)
      if (ix * iy < small * 0.25) continue
      // Both drawn where they cross, neither under a layer of its own.
      const cross = { left: Math.max(a.r.left, b.r.left), top: Math.max(a.r.top, b.r.top), width: ix, height: iy }
      if (!onTop(a.el, cross) || !onTop(b.el, cross)) continue
      const pair = `${nameOf(a.el)}  over  ${nameOf(b.el)}`
      if (overlapSaid.has(pair)) continue
      overlapSaid.add(pair)
      out.push({ check: 'overlap', element: pair, detail: `${Math.round(ix)}x${Math.round(iy)}px` })
    }
  }

  // e: the hand on everything pressable.
  for (const { el } of controls) {
    if (el.matches('input, textarea, select, [contenteditable=true]')) continue
    const cursor = css(el).cursor
    if (cursor !== 'pointer') say('hand', el, `cursor: ${cursor}`)
  }
  return { out, overlays: tops.length, inRoots: inRoots(document.body) }
}, { lights, overlay, edges }).catch((error) => ({ out: [{ check: 'audit', element: 'the page', detail: String(error.message).slice(0, 160) }] }))

/** The main window's page in front: its id, or null. */
const front = () => h.evaluate(() => [...document.querySelectorAll('[data-page]')].find((one) => !one.closest('[data-page-held]') && one.getClientRects().length)?.dataset.page ?? null).catch(() => null)
/** Until the page in front is `id` (or any page) and has stood still for a moment. */
const settle = async (id) => {
  let last = null
  for (let i = 0; i < 20; i++) {
    await wait(150)
    const now = await front()
    if (now && now === last && (!id || now === id)) break
    last = now
  }
  await wait(350)
  return front()
}
/** A window's main-process side, by a piece of its address. */
const winDo = (match, code, arg) => electron.evaluate(({ BrowserWindow }, [match, code, arg]) => {
  const w = BrowserWindow.getAllWindows().find((one) => !one.isDestroyed() && one.webContents.getURL().includes(match))
  return w ? new Function('w', 'arg', code)(w, arg) : null
}, [match, code, arg])
/** Whether a window draws its page under its traffic lights: a set place for them and no title bar of its own. */
const hasLights = (match) => winDo(match, 'const at = w.getWindowButtonPosition?.(); return !!at && w.getContentBounds().height === w.getBounds().height')
const slug = (text) => text.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

/**
 * One screen read at every size and in both looks. `open()` brings it up (again after a resize if `reopen`); `win` is
 * the page and `match` its window's address. `sized: false` for a window that keeps its own size (quick capture, a
 * sticky).
 */
async function screen(name, { open, win = h, match = 'view=home', sized = true, overlay = false, reopen = false, close, lights: hidden }) {
  if (ONLY && !ONLY.test(name)) return
  if (Date.now() - STARTED > BUDGET) { missed.push(`${name} (out of time)`); return }
  const errors = listen(win)
  const before = errors.length
  let ok
  try { ok = await open() } catch (error) { ok = false; console.log(`  (${name}: ${String(error.message).split('\n')[0].slice(0, 160)})`) }
  if (ok === false) { missed.push(name); fault(name, '-', 'reach', 'could not open it'); await closeAll(close); return }
  reached.push(name)
  const lights = hidden ?? (await hasLights(match))
  const sizes = sized ? SIZES : [[0, 0]]
  let looks = ['light', 'dark']
  for (const [w, hh] of sizes) {
    if (sized) {
      await winDo(match, 'w.setBounds({ x: 40, y: 40, width: arg[0], height: arg[1] })', [w, hh])
      await wait(350, win)
      if (reopen) { await closeAll(close); await open().catch(() => {}) }
    }
    const real = await win.evaluate(() => `${innerWidth}x${innerHeight}`).catch(() => '?')
    for (const look of looks) {
      await c.look(look)
      await win.mouse.move(1, 1).catch(() => {})
      await wait(150, win)
      const where = `${sized ? `${w}x${hh}` : real}${sized && real !== `${w}x${hh}` ? ` (is ${real})` : ''} ${look}`
      const { out } = await audit(win, { lights, overlay, edges: sized })
      for (const one of out) fault(name, where, one.check, one.element, one.detail)
      if (SHOTS) await win.screenshot({ path: join(SHOTS, `${slug(name)}-${sized ? `${w}x${hh}` : 'own'}-${look}.png`) }).catch(() => {})
    }
    looks = [...looks].reverse()
  }
  await c.look('light')
  for (const text of errors.slice(before)) fault(name, 'any', 'errors', text)
  await closeAll(close)
  if (sized) await winDo(match, 'w.setBounds({ x: 40, y: 40, width: arg[0], height: arg[1] })', SIZES[0])
}
/** Back to a plain page: whatever the screen opened, shut. */
async function closeAll(close) {
  if (close) await close().catch(() => {})
  for (let i = 0; i < 3; i++) {
    const open = await h.evaluate(() => !!document.querySelector('[role=dialog], [role=menu], [cmdk-dialog], [data-radix-popper-content-wrapper]')).catch(() => false)
    if (!open) break
    await h.keyboard.press('Escape')
    await wait(200)
  }
}

/** ⌘K, a command typed and run, as a person does. False if ⌘K has no such command. */
async function command(label) {
  await closeAll()
  await h.keyboard.press('Meta+k')
  await wait(350)
  await h.keyboard.type(label)
  await wait(400)
  const at = await h.evaluate((label) => {
    // ⌘K's commands are rows named by [data-action-label] (components/search.tsx), not cmdk's items.
    const items = [...document.querySelectorAll('[aria-label="Search"] [data-action-label]')].map((one) => one.closest('button') ?? one)
    const first = (one) => (one.querySelector('[data-action-label]') ?? one).textContent.trim()
    const item = items.find((one) => first(one) === label) ?? items.find((one) => first(one).startsWith(label))
    if (!item) return null
    item.setAttribute('data-qa-run', '')
    return true
  }, label)
  if (!at) { await h.keyboard.press('Escape'); await wait(200); return false }
  await h.locator('[data-qa-run]').first().click()
  await h.evaluate(() => document.querySelector('[data-qa-run]')?.removeAttribute('data-qa-run')).catch(() => {})
  await wait(500)
  return true
}
/**
 * Every "Go to …" ⌘K offers, read from where ⌘K makes them (home.tsx placesTo): one for each of the sidebar's places
 * (places.tsx SECTIONS) and the extra tabs and pages it names. ⌘K shows only four commands for typed words, so its
 * list cannot be read whole from the window; each is still run through ⌘K by its name, and one ⌘K lacks is a fault.
 */
async function placesInSearch() {
  const places = readFileSync(new URL('../src/renderer/src/components/haligtree/places.tsx', import.meta.url), 'utf8')
  const list = places.slice(places.indexOf('export const SECTIONS'), places.indexOf('\n]', places.indexOf('export const SECTIONS')))
  const names = [...list.matchAll(/\{ id: '[\w:]+',[^\n]*?label: (['"])(.*?)\1/g)].map((m) => m[2])
  const extra = HOME_SRC.slice(HOME_SRC.indexOf('const placesTo'), HOME_SRC.indexOf('const pageDoes'))
  for (const m of extra.matchAll(/\['([^']+)', '[\w:]+', '[^']+'\]/g)) names.push(m[1])
  return [...new Set(names)].map((name) => `Go to ${name}`)
}

const sandboxData = await h.evaluate(async () => {
  const captures = await window.api.captures.list()
  return { capture: captures.find((one) => one.status === 'open')?.id }
})
sandboxData.gem = (await c.v('items', 'nugget').catch(() => []))[0]?.id
const projects = await c.v('projects').catch(() => [])
const seen = new Set()

if (PARTS.includes('pages')) {
  // ⌘K's places, by their own names.
  const places = await placesInSearch()
  if (!places.length) fault('⌘K', '-', 'reach', 'no "Go to …" commands found')
  for (const label of places) {
    const name = label.replace(/^Go to /, '')
    await screen(name, { open: async () => { if (!(await command(label))) return false; const id = await settle(); if (id) seen.add(id); return !!id } })
  }
  // Every page home.tsx can draw that ⌘K's places did not reach, each its own way in.
  // A small PDF of its own, kept in the book as any dropped file is, for the reader.
  const { PDFDocument, StandardFonts } = await import('pdf-lib')
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let n = 1; n <= 3; n++) doc.addPage([420, 595]).drawText(`Page ${n} of a book read for every-screen.`, { x: 40, y: 540, size: 14, font })
  const bytes = [...(await doc.save())]
  const pdf = { name: 'every-screen.pdf', src: await h.evaluate(([name, bytes]) => window.api.saveFile(name, new Uint8Array(bytes)), ['every-screen.pdf', bytes]).catch(() => null) }
  const WAYS = {
    project: async () => { const id = projects.find((one) => one.name === 'The Hab')?.id ?? projects[0]?.id; if (!id) return false; await c.go('today'); await h.locator(`aside [data-project-row="${id}"]`).first().click(); return (await settle('project')) === 'project' },
    folders: async () => { await c.go('articles'); await h.locator('aside [data-side-folder]').first().click(); return (await settle('folders')) === 'folders' },
    source: async () => { await c.go('sources'); await settle('sources'); await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:source', { detail: 'attribution:Mary Shelley' }))); return (await settle()) === 'source' },
    pdf: async () => { if (!pdf.src) return false; await h.evaluate(([src, name]) => window.dispatchEvent(new CustomEvent('haligtree:pdf', { detail: { src, name } })), [pdf.src, pdf.name]); return (await settle()) === 'pdf' },
    // Out of any field first, by letting go of its focus: a click "on the page" at a fixed point lands on whatever Home
    // draws there that day (the week's digest card opened in its window, and ⌘O never reached the page picker).
    pick: async () => { await c.go('home'); await settle(); await h.evaluate(() => document.activeElement?.blur?.()); await h.keyboard.press('Meta+o'); return (await settle()) === 'pick' }
  }
  // The pane's page chooser (PanePage): from ⌘O's picker to Settings, the page drawn when no other id matched.
  const chooser = HOME_SRC.slice(HOME_SRC.indexOf("{view.id === 'pick' ? ("), HOME_SRC.indexOf('<SettingsView focus={view.focus}'))
  const registry = [...new Set([...chooser.matchAll(/view\.id === '([\w:]+)'/g)].map((m) => m[1])), 'settings']
  console.log(`(home.tsx draws ${registry.length} pages: ${registry.join(', ')}; ⌘K's places reached ${[...seen].join(', ')})`)
  for (const id of registry) {
    if (seen.has(id)) continue
    // A web page needs the internet, which a test run never has (HALIGTREE_QA_AWAY).
    if (id === 'web') { console.log('  (web: a page from the internet; not reachable off line, by design)'); continue }
    await screen(`page ${id}`, { open: WAYS[id] ?? (async () => { await c.go(id); return (await settle()) === id }) })
  }
}

if (PARTS.includes('tabs')) {
  // Inside each place: every tab bar's tabs and Settings' sections, as drawn.
  const places = await placesInSearch()
  const extra = [['What can Haligtree do', 'powers'], ['Journal', 'day'], ['Calendar', 'calendar'], ['Review', 'review'], ['Files', 'media'], ['Stats', 'stats'], ['Settings', 'settings']]
  const ways = [...places.map((label) => [label.replace(/^Go to /, ''), label]), ...extra.map(([name, id]) => [name, id])]
  const walked = new Set()
  for (const [name, how] of ways) {
    if (Date.now() - STARTED > BUDGET) { missed.push(`${name}'s tabs (out of time)`); continue }
    const go = async () => { if (how.startsWith('Go to ')) { if (!(await command(how))) return null } else await c.go(how); return settle() }
    const id = await go()
    if (!id || walked.has(id)) continue
    walked.add(id)
    const tabs = await h.evaluate((id) => {
      const page = [...document.querySelectorAll(`[data-page="${id}"]`)].find((one) => !one.closest('[data-page-held]') && one.getClientRects().length)
      if (!page) return []
      const found = []
      for (const bar of page.querySelectorAll('[role=tablist], [data-sections]')) {
        if (!bar.getClientRects().length || bar.closest('[role=dialog], [role=menu]')) continue
        for (const tab of bar.querySelectorAll('[role=tab], [data-section]')) {
          // Found again after a page change by what names it: its chip's value, its section, its label.
          const label = (tab.getAttribute('data-section') ?? tab.getAttribute('aria-label') ?? tab.innerText.split('\n')[0]).trim()
          const css = (k, v) => `[${k}="${v.replace(/"/g, '\\"')}"]`
          const sel = tab.hasAttribute('data-section') ? `[data-sections] ${css('data-section', label)}` : tab.hasAttribute('data-chip') ? `[role=tablist] [role=tab]${css('data-chip', tab.getAttribute('data-chip'))}` : tab.hasAttribute('aria-label') ? `[role=tablist] [role=tab]${css('aria-label', label)}` : null
          if (label && tab.getAttribute('aria-selected') !== 'true' && tab.getAttribute('aria-current') !== 'page') found.push({ label, sel })
        }
        if (found.length) break // the page's own bar, the first drawn
      }
      return found.filter((one, at) => found.findIndex((other) => other.label === one.label) === at).slice(0, 14)
    }, id)
    for (const { label: tab, sel } of tabs) {
      await screen(`${name} › ${tab}`, { open: async () => {
        if ((await front()) !== id) await go()
        const hit = sel ? h.locator(`[data-page="${id}"] ${sel}`).first() : h.locator(`[data-page="${id}"] [role=tablist] [role=tab]`).filter({ hasText: tab }).first()
        await hit.click()
        return !!(await settle())
      } })
    }
  }
}

if (PARTS.includes('modes')) {
  const month = new Date().toISOString().slice(0, 7)
  const MODES = [
    ['A note', async () => (sandboxData.capture ? (await c.send('capture', sandboxData.capture), !!(await settle())) : false)],
    ['A gem', async () => (sandboxData.gem ? (await c.send('nugget', sandboxData.gem), !!(await settle())) : false)],
    ['Quiet room', async () => { await c.go('day'); await settle('day'); await h.locator('[data-way-write]').first().click(); await wait(700); return h.evaluate(() => !!document.querySelector('[data-room]')) }],
    ['Read through', async () => { await h.evaluate((id) => window.dispatchEvent(new CustomEvent('haligtree:read', { detail: id })), sandboxData.capture); await wait(1200); return h.evaluate(() => !!document.querySelector('[role=dialog][aria-label="Reading"]')) }],
    ['Decide', async () => { await c.go('decide'); await wait(1000); return h.evaluate(() => !!document.querySelector('[role=dialog]')) }],
    ['Tidy', async () => { await c.go('tidy'); await wait(1000); return h.evaluate(() => !!document.querySelector('[role=dialog]')) }],
    ['Inbox sort', async () => command('Sort out the Inbox')],
    ['Close the day', async () => command('Close the day')],
    ['Close the week', async () => command('Close the week')],
    ['Review session', async () => { await c.go('review', ':today'); return !!(await settle()) }],
    ['A digest', async () => { await h.evaluate((id) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: id })), `month:${month}`); await wait(1500); return true }],
    ["What's new", async () => command("What's new")],
    ['Start focus (its lengths)', async () => { await c.send('search', 'focus'); await wait(700); return h.evaluate(() => !!document.querySelector('[cmdk-dialog], [role=dialog]')) }]
  ]
  for (const [name, open] of MODES) await screen(name, { open, reopen: false })
}

if (PARTS.includes('windows')) {
  // Quick capture, the one-line pill and the grown box: its own size, both looks.
  await screen('Quick capture', { win: box, match: '', sized: false, lights: false, open: async () => { await box.evaluate(() => window.api.revealPrompt()); await wait(800, box); return true }, close: () => box.evaluate(() => window.api.hidePrompt()) })
  // A small note window, from a row's "Open in a small window" in the Inbox.
  await c.go('inbox')
  await settle('inbox')
  const row = h.locator('[data-page="inbox"] [data-row-menu]').first()
  let small = null
  if (await row.count()) {
    await row.click({ button: 'right' }).catch(() => {})
    await wait(400)
    await h.getByRole('menuitem', { name: 'Open in a small window' }).first().click().catch(() => {})
    for (let i = 0; i < 30 && !small; i++) (await wait(200), (small = electron.windows().find((w) => /[?&]small=/.test(w.url()))))
  }
  if (small) {
    const at = small.url().slice(small.url().indexOf('?'))
    await small.waitForLoadState('domcontentloaded')
    await screen('Small note window', { win: small, match: at, open: async () => true })
    await winDo(at, 'w.close()')
  } else { missed.push('Small note window'); fault('Small note window', '-', 'reach', 'the Inbox row\'s "Open in a small window" opened none') }
  // The Today sticky.
  let sticky = electron.windows().find((w) => w.url().includes('type=today'))
  if (!sticky) {
    await h.evaluate(() => window.api.openSticky('view', 'today', 'Today', false))
    for (let i = 0; i < 40 && !(sticky = electron.windows().find((w) => w.url().includes('type=today'))); i++) await wait(200)
  }
  if (sticky) await screen('Today sticky', { win: sticky, match: 'type=today', sized: false, open: async () => (await wait(1000, sticky), true) })
  else { missed.push('Today sticky'); fault('Today sticky', '-', 'reach', 'no sticky window opened') }
}

if (PARTS.includes('popovers')) {
  const menuOpen = () => wait(500).then(() => h.evaluate(() => !!document.querySelector('[role=menu], [cmdk-dialog], [role=dialog], [data-slot=popover-content]')))
  await screen('⌘K', { overlay: true, reopen: true, open: async () => { await c.go('home'); await settle(); await h.keyboard.press('Meta+k'); return menuOpen() } })
  await screen("A row's right-click (Inbox)", { overlay: true, reopen: true, open: async () => { if ((await front()) !== 'inbox') { await c.go('inbox'); await settle('inbox') } await h.locator('[data-page="inbox"] [data-row-menu]').first().click({ button: 'right' }); return menuOpen() } })
  await screen("A task's right-click (Today)", { overlay: true, reopen: true, open: async () => { if ((await front()) !== 'today') { await c.go('today'); await settle('today') } await h.locator('[data-page="today"] [data-task-row]').first().click({ button: 'right' }); return menuOpen() } })
  await screen('Cover menu (Home)', { overlay: true, reopen: true, open: async () => { if ((await front()) !== 'home') { await c.go('home'); await settle('home') } const cover = h.locator('[data-cover-menu]').first(); if (!(await cover.count())) return false; await cover.hover().catch(() => {}); await cover.click({ force: true }); return menuOpen() } })
  // Each page's "…" and other menu buttons in its header (up to two a page).
  for (const id of ['inbox', 'articles', 'nuggets', 'today', 'calendar', 'goals', 'review', 'media', 'feed']) {
    await c.go(id)
    if ((await settle()) !== id) continue
    const menus = await h.evaluate((id) => {
      const page = [...document.querySelectorAll(`[data-page="${id}"]`)].find((one) => !one.closest('[data-page-held]') && one.getClientRects().length)
      const header = page?.querySelector('header') ?? page
      return [...(header?.querySelectorAll('button[aria-haspopup=menu], button[aria-haspopup=dialog]') ?? [])].filter((one) => one.getClientRects().length).slice(0, 2).map((one, at) => (one.setAttribute('data-qa-menu', `${id}-${at}`), one.getAttribute('aria-label') ?? one.innerText.trim().slice(0, 20) ?? `menu ${at}`))
    }, id)
    for (const [at, label] of menus.entries()) {
      await screen(`${id} › "${label || '…'}" menu`, { overlay: true, reopen: true, open: async () => {
        if ((await front()) !== id) { await c.go(id); await settle(id) }
        let button = h.locator(`[data-qa-menu="${id}-${at}"]`)
        if (!(await button.count())) button = h.locator(`[data-page="${id}"] header button[aria-haspopup]`).nth(at)
        await button.click()
        return menuOpen()
      } })
    }
  }
}

await c.close()
// The table: one line a fault, the sizes and looks it showed in.
const rows = [...faults.values()].map((one) => ({ ...one, where: [...one.where].join('; ') }))
const order = ['reach', 'lights', 'cut', 'overlap', 'edge', 'hand', 'errors', 'open', 'audit']
rows.sort((p, q) => p.screen.localeCompare(q.screen) || order.indexOf(p.check) - order.indexOf(q.check))
for (const one of rows) console.log(`FAIL  ${one.screen} | ${one.check} | ${one.element}${one.detail ? ` | ${one.detail}` : ''} | ${one.where}`)
const counts = order.map((check) => [check, rows.filter((one) => one.check === check).length]).filter(([, n]) => n)
console.log(`\n${reached.length} screens read in ${Math.round((Date.now() - STARTED) / 1000)}s; ${rows.length} faults (${counts.map(([k, n]) => `${k} ${n}`).join(', ')})${missed.length ? `; not reached: ${missed.join(', ')}` : ''}`)
if (SHOTS) writeFileSync(join(SHOTS, 'every-screen.json'), JSON.stringify({ reached, missed, faults: rows }, null, 1))
if (rows.length === 0) console.log('PASS  every screen clean')
process.exit(rows.length ? 1 : 0)
