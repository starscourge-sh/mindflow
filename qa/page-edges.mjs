// One column per page (the owner, 26 Nov: "dont look aligned once again width-wise"). An everyday person opens each
// main page, a note with works cited, mentions and its source, a gem, and Home, at 1440 and at 900 wide: every part in
// the page's column (a panel, an island, a heading, a list) starts and ends on the same edges as its neighbours.
// The app's two edges (main.css --list-edge, --list-ink): a panel's own edge (or a chip's pill, a row's highlight)
// sits on the column's box edge with its words inside it; a part with no box puts its words on the ink edge, 8 px in.
// A panel's right edge is seen, so it sits on the column's right; words are ragged there and only must not run past it.
// Fails on any part more than 2 px off its page's column, unless it is a named exception below, with its reason.
// QA_SHOTS=dir keeps each page's picture at both widths, light and dark; QA_EDGES=1 prints every part's edges.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/page-edges.mjs
import { checks } from './harness.mjs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

// Deliberate exceptions: a part, by its data- name or words, on a page ('*' for every page), with why it may leave.
// Matched against the part's name and what set its edge ("via"); `words: true` excuses only a part with no box.
const EXCEPTIONS = [
  { page: '*', match: /^\[data-chips\]/, why: 'a page\'s own tab row (Day/Week/Month, Goals\' kinds) sits under the window\'s tabs, on the list\'s edges that qa/list-edges.mjs holds, not on a sheet\'s' },
  { page: '*', match: /data-three-band/, why: 'Today\'s three band rounds its rows a hair outside them, 2.5px at the sides (the owner, 25 Nov)' },
  { page: /^(settings|powers)/, words: true, match: /^(h2|header|\[data-group\]) /, why: 'a heading over an island sits 4px in from it, the shared Island title (ui.tsx), as in every popover and panel' },
  { page: /^settings/, match: /data-reader-card|mf-cloth/, why: 'Settings\' 3D book stands centred in its group, a picture, not a part of the column (the owner, 26 Nov: keep it)' },
]

const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900, at: CALM_HOUR })
const { h, v, go } = c
const shots = process.env.QA_SHOTS
const loud = !!process.env.QA_EDGES

/** Every part in the page's column, with its edges as a person sees them. `note`: measure the open note, else the page. */
const parts = (note) => h.evaluate((note) => {
  // A page's own column: the shared ones, and the two pages that draw their own (What Haligtree can do, Settings).
  const COLUMN = '.page-column, .page-sheet, .page-narrow, [data-powers-tab], [data-settings-column]'
  const PART = `${COLUMN}, .note-column, [data-chrome], [data-works-cited], [data-page-part], [role="tablist"], [data-home-feature]`
  const panes = [...document.querySelectorAll('[class*="@container/page"]')].filter((one) => one.getBoundingClientRect().width > 0)
  const scope = note ? document.querySelector('.note-pane[data-open]') : panes.find((one) => one.querySelector(PART)) ?? document.querySelector('main')
  if (!scope) return []
  // Seen as a person sees it: laid out, on screen, and not inside anything faded out or hidden (a row's hover tools).
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight * 6 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) }
  // A box a person sees: a fill, a frame on three sides or more, a picture, or a rounded window on one (overflow hidden).
  const filled = (el) => {
    const s = getComputedStyle(el)
    const bg = s.backgroundColor.match(/[\d.]+/g)?.map(Number) ?? []
    const paint = (bg.length === 4 ? bg[3] > 0.02 : bg.length === 3) || s.backgroundImage !== 'none'
    const sides = ['Top', 'Right', 'Bottom', 'Left'].filter((side) => parseFloat(s[`border${side}Width`]) > 0 && !/rgba\(.*, 0\)$|transparent/.test(s[`border${side}Color`])).length
    const window = s.overflow === 'hidden' && s.borderTopLeftRadius !== '0px' && el.getBoundingClientRect().height > 24
    return paint || sides >= 3 || window || /^(IMG|CANVAS|VIDEO)$/.test(el.tagName)
  }
  const name = (el) => {
    const data = [...el.attributes].map((a) => a.name).find((n) => n.startsWith('data-') && !/^data-(chrome|state|slot|now|open|private)$/.test(n))
    const words = (el.querySelector('h1, h2, h3, h4, [data-label]')?.textContent || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
    return `${data ? `[${data}]` : el.className.toString().split(' ').find((k) => k.startsWith('page-') || k === 'note-column') ?? el.tagName.toLowerCase()} ${words}`.trim()
  }
  let all = [...scope.querySelectorAll(PART)].filter(seen).filter((el) => !el.closest('[data-tab-row], [data-sidebar], aside, [role="dialog"], [data-composer], [data-floating], [data-pick-bar]'))
  // The leaves: a part holding parts is measured through them. The works cited is a part of its own.
  all = all.filter((el) => el.matches('[data-works-cited]') || !all.some((other) => other !== el && el.contains(other)))
  // A page drawn as one column holding everything: its blocks, one level down, are the parts (a wrapper of one block
  // stands for that block; a block less than half the column wide sits beside others in a row or grid, not on it).
  all = all.flatMap((el) => {
    if (!el.matches(COLUMN) || filled(el) || el.matches('[data-chrome]')) return [el]
    const width = el.getBoundingClientRect().width
    const kids = [...el.children].map((one) => { while (one.children.length === 1 && !filled(one)) one = one.children[0]; return one })
      .filter((one) => seen(one) && one.getBoundingClientRect().width >= width * 0.5)
    return kids.length >= 2 ? kids : [el]
  })
  const editor = note && scope.querySelector('.tiptap.ProseMirror.haligtree-editor')
  if (editor && seen(editor)) all.unshift(editor)
  // A box inside a part, never one of its descendants' clipped insides (a blurred backdrop scaled past its card).
  // Not spilling out of a box that clips it (a tile's picture scaled past its tile shows only in the tile; a rolling
  // count's hidden copies sit outside their window). A box standing out past its part's own edges is seen, and counts.
  const within = (one, el, r = one.getBoundingClientRect()) => {
    for (let up = one.parentElement; up && up !== scope; up = up.parentElement) {
      if (getComputedStyle(up).overflowX === 'visible') continue
      const u = up.getBoundingClientRect()
      if (r.left < u.left - 1 || r.right > u.right + 1) return false
    }
    return true
  }
  const boxes = (el) => [...el.querySelectorAll('*')].filter((one) => seen(one) && filled(one) && within(one, el) && !(el === editor && one.closest('[data-works-cited]')) && !one.parentElement.closest('[data-home-feature]'))
  return all.map((el) => {
    const box = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    const inner = { left: box.left + parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth), right: box.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth) }
    const tag = (one) => one && `${one.tagName.toLowerCase()}${[...one.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}]`).slice(0, 2).join('')}.${String(one.className).split(' ').slice(0, 4).join('.')}`
    const out = (left, right, panel, wide, via) => ({ via: tag(via), name: name(el), left: Math.round(left), right: Math.round(right), panel, wide, top: Math.round(box.top), height: Math.max(1, Math.round(Math.min(box.height, innerHeight))) })
    if (el !== editor && filled(el)) return out(box.left, box.right, true, true, el)
    // The page's own line (ui.tsx Page, `header.page-column`): its hairline runs the whole pane, as the window's bar does,
    // and its count and tools are set from the right (qa/list-toolbar-steady.mjs); its left is empty since the tabs float
    // at the foot of the pane (1 Dec). So it is measured by where its tools end, on the right, never by where they start.
    if (el.matches('header.page-column') && parseFloat(s.borderBottomWidth) > 0) {
      // What is drawn there: words, marks and boxes, never one clipped out of the line or hidden from a person.
      const drawn = [...el.querySelectorAll('*')].filter((one) => seen(one) && within(one, el) && (filled(one) || one.tagName === 'svg' || one.matches('[aria-hidden="true"]:empty') || [...one.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) && !one.closest('[aria-hidden="true"]:not(svg):not(:empty)'))
        .map((one) => one.getBoundingClientRect())
      if (!drawn.length) return null
      const first = Math.min(...drawn.map((r) => r.left)), last = Math.max(...drawn.map((r) => r.right))
      return { ...out(first, last, false, false, el), line: true, from: Math.round(inner.left), to: Math.round(inner.right) }
    }
    // A wide box inside it (at least half its width and a line tall): its own edges are the part's.
    const inside = boxes(el)
    const wide = inside.filter((one) => { const r = one.getBoundingClientRect(); return r.width >= (inner.right - inner.left) * 0.5 && r.height >= 24 })
    const outer = wide.filter((one) => !wide.some((other) => other !== one && other.contains(one)))
    if (outer.length && el !== editor) return out(Math.min(...outer.map((one) => one.getBoundingClientRect().left)), Math.max(...outer.map((one) => one.getBoundingClientRect().right)), true, true, outer.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)[0])
    // Else where its ink starts and ends (a word, an icon, or a small box such as a chip's pill): what a person sees,
    // never the part's own invisible box, which may run past the column with nothing drawn there.
    let left = Infinity, right = -Infinity, boxed = false, via = null
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (!node.textContent.trim() || (el === editor && node.parentElement.closest('[data-works-cited]')) || !seen(node.parentElement)) continue
      const range = document.createRange(); range.selectNodeContents(node)
      // Words scrolled or clipped out of the part (a rolling count's hidden copies, a truncated line) are not seen.
      for (const r of range.getClientRects()) if (r.width > 0 && within(node, el, r)) { left = Math.min(left, r.left); right = Math.max(right, r.right) }
    }
    // A folder's disclosure chevron is Finder's, in the row's own margin (side-folder-section.tsx), as qa/list-edges.mjs reads it;
    // so is a row's grip (carry.tsx `data-grip`), shown in that margin on the row under the pointer or the keys.
    for (const icon of el.querySelectorAll('svg')) if (seen(icon) && within(icon, el) && !icon.closest('[aria-hidden="true"]:not(svg), [data-folder-page-fold], [data-grip]')) { left = Math.min(left, icon.getBoundingClientRect().left); right = Math.max(right, icon.getBoundingClientRect().right) }
    // A small box holding words (a chip's pill) is a box; one with none (a tick, a colour bar) is a mark, on the ink edge.
    // A row's picture tile (`data-row-mark`) is its mark on the ink edge, as a tick is, never the part's box: a list with
    // no heading over its first row (a folder's own list) read its first tile as the column's box edge, 9 px in.
    if (el !== editor) for (const one of inside) { const r = one.getBoundingClientRect(); right = Math.max(right, r.right); if (r.left < left - 0.5) { left = r.left; via = one; boxed = !one.closest('[data-row-mark]') && (!!one.textContent.trim() || r.width > 24) } }
    // A part with no ink at all (an empty holder) is not a part a person sees.
    if (!Number.isFinite(left)) return null
    return out(left, right, boxed, false, via)
  }).filter(Boolean)
}, note)

// The edge the most of the page stands on: each part counts by its height, so a sparse page's one big list outweighs
// a heading or a stray line, and no single small part decides the column.
const mode = (list) => { const n = new Map(); for (const [x, w] of list) { const key = [...n.keys()].find((k) => Math.abs(k - x) <= 2) ?? x; n.set(key, (n.get(key) ?? 0) + w) } return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] }
const INK = await h.evaluate(() => { const s = getComputedStyle(document.documentElement); const rem = parseFloat(s.fontSize); return Math.round((parseFloat(s.getPropertyValue('--list-ink')) - parseFloat(s.getPropertyValue('--list-edge'))) * rem) || 8 })

async function measure(page, width, note = false) {
  // A page that has not drawn its parts yet is waited for (a few half seconds at most), never read as empty; if it still
  // shows none, the "every part starts on the column" check below fails loudly.
  let raw = await parts(note)
  for (let i = 0; i < 6 && !raw.some((one) => !one.line); i++) { await h.waitForTimeout(500); raw = await parts(note) }
  const found = raw.map((one) => ({ ...one, edge: one.panel ? one.left : one.left - INK }))
  const excused = (one) => EXCEPTIONS.some((x) => (x.page === '*' || x.page === page || (x.page instanceof RegExp && x.page.test(page))) && (!x.words || !one.panel) && x.match.test(`${one.name} ${one.via ?? ''}`))
  const lines = found.filter((one) => one.line)
  const counted = found.filter((one) => !one.line && !excused(one))
  // The column: the box edge most parts share on the left, and the right edge most wide panels share.
  const left = mode(counted.map((one) => [one.edge, one.height]))
  const panels = counted.filter((one) => one.wide)
  // With no wide panel the column's right edge is drawn by nothing: words are ragged there, so the right is where the
  // furthest of them ends (a folder's list of short titles under a long header line set it 245 px short, 27 Nov).
  const right = panels.length ? mode(panels.map((one) => [one.right, one.height])) : Math.max(...counted.map((one) => one.right))
  const off = counted.filter((one) => Math.abs(one.edge - left) > 2 || (one.wide ? Math.abs(one.right - right) > 2 : one.right > right + 2))
  // The page's line: what it draws stays between its edges (a pill or a button's hover box may stand on the box edge, 8px
  // out), and stands on one of them: set from the left on its ink edge (a count alone), or set from the right ending on its
  // right ink edge (a ghost button's icon a few px inside it).
  for (const one of lines) {
    const start = one.left - one.from, end = one.right - one.to
    if (loud) console.log(`   line ${one.name}: inner ${one.from}..${one.to}, drawn ${one.left}..${one.right}`)
    check(`${page} at ${width}: the page's line holds its tools on its edges (inner ${one.from}..${one.to})`,
      start >= -INK - 2 && end <= 2 && (start <= 2 || end >= -INK - 2),
      `${one.name}: drawn ${one.left}..${one.right} (${start} from its left, ${end} from its right)`)
  }
  if (loud) console.log(`${page} @${width}: box edge ${left}, ink edge ${left + INK}, right ${right}\n` + found.map((one) => `   ${String(one.left).padStart(5)} ${String(one.right).padStart(5)}  ${one.wide ? 'panel' : one.panel ? 'box  ' : 'words'}  ${excused(one) ? '(excused) ' : ''}${one.name}${one.via ? `  via ${one.via}` : ''}`).join('\n'))
  check(`${page} at ${width}: every part starts on the column (box ${left}, words ${left + INK}) and ends on its right (${right})`, counted.length > 0 && !off.length,
    off.map((one) => `${one.name}: ${one.left}..${one.right} (${one.panel ? 'box' : 'words'}, ${one.edge - left} left, ${one.right - right} right)`).join(' | ') || `${counted.length} parts`)
  if (shots) await c.both(`${shots}/edges-${page}-${width}`)
}

const PAGES = ['home', 'day', 'weekpage', 'monthpage', 'goals', 'alltasks', 'media', 'feed', 'review', 'powers', 'whatsnew', 'settings', 'stats', 'articles', 'archived']
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  const notes = await v('items', 'article')
  const gems = await v('items', 'nugget')
  // The sandbox's page that cites two works, is linked from a gem and links out (lib/sandbox-seed.ts).
  const cited = notes.find((one) => one.title === "The creature's three books")
  const gem = gems.find((one) => one.kind === 'quote' && one.attribution && one.medium)
  for (const width of [1440, 900]) {
    await c.size(width, 900)
    for (const page of PAGES) { await go(page); await h.waitForTimeout(700); await measure(page, width) }
    // A folder's page: the first folder in Writing.
    await go('articles')
    const folder = h.locator('[data-folder-open]').first()
    if (await folder.count()) { await folder.click(); await h.waitForTimeout(900); await measure('folder', width) }
    // Settings' Permissions island, under Help: scrolled into view, measured with Settings' other parts there.
    await go('settings')
    if (await h.locator('[data-section="Help"]').count()) { await h.click('[data-section="Help"]'); await h.waitForTimeout(700) }
    if (await h.locator('[data-group="Permissions"]').count()) { await h.locator('[data-group="Permissions"]').first().scrollIntoViewIfNeeded(); await h.waitForTimeout(500); await measure('settings-permissions', width) }
    else check('settings: the Permissions island is there to measure', false, '')
    // The note and the gem, their foot scrolled into view, where the parts are.
    for (const [page, type, one] of [['note-cited', 'article', cited], ['gem', 'nugget', gem]]) {
      if (!one) { check(`${page}: the sandbox has one to open`, false, ''); continue }
      await c.send(type, one.id); await h.waitForTimeout(1600)
      await h.evaluate(() => document.querySelector('.note-pane[data-open] [data-note-foot], .note-pane[data-open] [data-mentions]')?.scrollIntoView({ block: 'center' }))
      await h.waitForTimeout(500)
      await measure(page, width, true)
    }
  }
} finally {
  await c.close()
}
done()
