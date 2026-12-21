/** How far under its bar a page starts: from the bar's foot to the first line of words, picture, border or fill under it. Null with no bar. */
export const topGap = (h) => h.evaluate(() => {
  const page = [...document.querySelectorAll('[data-page]')].filter((one) => one.checkVisibility() && one.getBoundingClientRect().width).at(-1)
  const bar = [...(page?.querySelectorAll('header') ?? [])].find((one) => one.checkVisibility() && one.className.includes('h-10'))
  if (!bar) return null
  const column = bar.parentElement
  const from = bar.getBoundingClientRect().bottom
  let top = Infinity, what = ''
  const seen = (one) => one.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  // Where it shows, not where it is laid: a page's painting is drawn a little taller than the frame that cuts it.
  const shown = (y, el) => { for (let up = el.parentElement; up && up !== column; up = up.parentElement) if (getComputedStyle(up).overflowY !== 'visible') y = Math.max(y, up.getBoundingClientRect().top); return y }
  const take = (at, el, kind) => { const y = at >= from - 40 && at < top ? shown(at, el) : at; if (y >= from - 2 && y < top) (top = y, what = `${kind} ${(el.innerText ?? '').trim().slice(0, 24).replace(/\n/g, ' ')}`) }
  const walk = document.createTreeWalker(column, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.nodeType === 3 ? n.parentElement : n
    if (!el || bar.contains(el) || el.closest('[data-page-contents], [data-float-switch], .sr-only') || !seen(el)) continue
    if (n.nodeType === 3) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) if (b.width > 1 && b.height > 1) take(b.top, el, 'words') ; continue }
    const b = el.getBoundingClientRect(); if (b.width < 6 || b.height < 6) continue
    const c = getComputedStyle(el)
    const edge = parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== 'none' && !/, 0\)$|transparent/.test(c.borderTopColor)
    const fill = c.backgroundColor !== 'rgba(0, 0, 0, 0)' && !/\/ 0\)$/.test(c.backgroundColor)
    if (/^(IMG|SVG|CANVAS|VIDEO|svg)$/.test(el.tagName) || edge || fill) take(b.top, el, el.tagName.toLowerCase() + (edge ? ' edge' : fill ? ' fill' : ''))
  }
  return { gap: Math.round((top - from) * 10) / 10, what }
})
