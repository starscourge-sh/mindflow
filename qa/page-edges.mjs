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
const EXCEPTIONS = [
  { page: '*', match: /^\[data-chips\]/, why: 'a page\'s own tab row (Day/Week/Month, Goals\' kinds) sits under the window\'s tabs, on the list\'s edges that qa/list-edges.mjs holds, not on a sheet\'s' },
]

const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900, at: CALM_HOUR })
const { h, v, go } = c
const shots = process.env.QA_SHOTS
const loud = !!process.env.QA_EDGES

/** Every part in the page's column, with its edges as a person sees them. `note`: measure the open note, else the page. */
const parts = (note) => h.evaluate((note) => {
  const PART = '.page-column, .page-narrow, .page-sheet, .note-column, [data-chrome], [data-works-cited], [data-page-part], [role="tablist"], [data-home-feature]'
  const panes = [...document.querySelectorAll('[class*="@container/page"]')].filter((one) => one.getBoundingClientRect().width > 0)
  const scope = note ? document.querySelector('.note-pane[data-open]') : panes.find((one) => one.querySelector(PART)) ?? document.querySelector('main')
  if (!scope) return []
  const seen = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 && r.bottom > 0 && r.top < innerHeight * 6 }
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
    if (!el.matches('.page-column, .page-sheet, .page-narrow') || filled(el) || el.matches('[data-chrome]')) return [el]
    const width = el.getBoundingClientRect().width
    const kids = [...el.children].map((one) => { while (one.children.length === 1 && !filled(one)) one = one.children[0]; return one })
      .filter((one) => seen(one) && one.getBoundingClientRect().width >= width * 0.5)
    return kids.length >= 2 ? kids : [el]
  })
  const editor = note && scope.querySelector('.tiptap.ProseMirror.haligtree-editor')
  if (editor && seen(editor)) all.unshift(editor)
  // A box inside a part, never one of its descendants' clipped insides (a blurred backdrop scaled past its card).
  const within = (one, el) => { const r = one.getBoundingClientRect(), b = el.getBoundingClientRect(); return r.left >= b.left - 2 && r.right <= b.right + 2 }
  const boxes = (el) => [...el.querySelectorAll('*')].filter((one) => seen(one) && filled(one) && within(one, el) && !(el === editor && one.closest('[data-works-cited]')) && !one.parentElement.closest('[data-home-feature]'))
  return all.map((el) => {
    const box = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    const inner = { left: box.left + parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth), right: box.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth) }
    const out = (left, right, panel, wide) => ({ name: name(el), left: Math.round(left), right: Math.round(right), panel, wide, top: Math.round(box.top) })
    if (el !== editor && filled(el)) return out(box.left, box.right, true, true)
    // A wide box inside it (at least half its width and a line tall): its own edges are the part's.
    const inside = boxes(el)
    const wide = inside.filter((one) => { const r = one.getBoundingClientRect(); return r.width >= (inner.right - inner.left) * 0.5 && r.height >= 24 })
    const outer = wide.filter((one) => !wide.some((other) => other !== one && other.contains(one)))
    if (outer.length && el !== editor) return out(Math.min(...outer.map((one) => one.getBoundingClientRect().left)), Math.max(...outer.map((one) => one.getBoundingClientRect().right)), true, true)
    // Else where its first ink starts (a word, an icon, or a small box such as a chip's pill), and its inner right edge.
    let left = Infinity, boxed = false
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (!node.textContent.trim() || (el === editor && node.parentElement.closest('[data-works-cited]')) || !seen(node.parentElement)) continue
      const range = document.createRange(); range.selectNodeContents(node)
      // Words scrolled or clipped out of the part (a rolling count's hidden copies, a truncated line) are not seen.
      for (const r of range.getClientRects()) if (r.width > 0 && r.left >= box.left - 1 && r.right <= box.right + 1) left = Math.min(left, r.left)
    }
    for (const icon of el.querySelectorAll('svg')) if (seen(icon) && within(icon, el) && !icon.closest('[aria-hidden="true"]:not(svg)')) left = Math.min(left, icon.getBoundingClientRect().left)
    // A small box holding words (a chip's pill) is a box; one with none (a tick, a colour bar) is a mark, on the ink edge.
    if (el !== editor) for (const one of inside) { const r = one.getBoundingClientRect(); if (r.left < left - 0.5) { left = r.left; boxed = !!one.textContent.trim() } }
    return out(Number.isFinite(left) ? left : inner.left, inner.right, boxed, false)
  })
}, note)

const mode = (list) => { const n = new Map(); for (const x of list) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] }
const INK = await h.evaluate(() => { const s = getComputedStyle(document.documentElement); const rem = parseFloat(s.fontSize); return Math.round((parseFloat(s.getPropertyValue('--list-ink')) - parseFloat(s.getPropertyValue('--list-edge'))) * rem) || 8 })

async function measure(page, width, note = false) {
  const found = (await parts(note)).map((one) => ({ ...one, edge: one.panel ? one.left : one.left - INK }))
  const excused = (one) => EXCEPTIONS.some((x) => (x.page === '*' || x.page === page) && x.match.test(one.name))
  const counted = found.filter((one) => !excused(one))
  // The column: the box edge most parts share on the left, and the right edge most wide panels share.
  const left = mode(counted.map((one) => one.edge))
  const panels = counted.filter((one) => one.wide)
  const right = panels.length ? mode(panels.map((one) => one.right)) : mode(counted.map((one) => one.right))
  const off = counted.filter((one) => Math.abs(one.edge - left) > 2 || (one.wide ? Math.abs(one.right - right) > 2 : one.right > right + 2))
  if (loud) console.log(`${page} @${width}: box edge ${left}, ink edge ${left + INK}, right ${right}\n` + found.map((one) => `   ${String(one.left).padStart(5)} ${String(one.right).padStart(5)}  ${one.wide ? 'panel' : one.panel ? 'box  ' : 'words'}  ${excused(one) ? '(excused) ' : ''}${one.name}`).join('\n'))
  check(`${page} at ${width}: every part starts on the column (box ${left}, words ${left + INK}) and ends on its right (${right})`, counted.length > 0 && !off.length,
    off.map((one) => `${one.name}: ${one.left}..${one.right} (${one.panel ? 'box' : 'words'}, ${one.edge - left} left, ${one.right - right} right)`).join(' | ') || `${counted.length} parts`)
  if (shots) await c.both(`${shots}/edges-${page}-${width}`)
}

const PAGES = ['home', 'day', 'weekpage', 'monthpage', 'goals', 'alltasks', 'media', 'feed', 'powers', 'whatsnew', 'settings', 'stats', 'articles']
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
    const folder = h.locator('[data-folder-tile], [data-folder]').first()
    if (await folder.count()) { await folder.click(); await h.waitForTimeout(900); await measure('folder', width) }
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
