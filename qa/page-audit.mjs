// What a page shows that is plainly wrong, looked for in the main window with every frame (qa/sandbox-lib.mjs), and
// written beside the run's sheets as "<frames>.seen.txt" for the reader of the sheets (qa/reading-sheets.md). These are
// leads for the eye, not checks: the owner (13 Dec) asked for the sheets to be read for visual bugs, inconsistencies,
// lack of synergy, duplication, vagueness and spacing, "nothing stopping you from making the checks more comprehensive".
// Runs inside the page: no imports, nothing kept between calls. Each finding: [kind, what a person sees].
export function audit() {
  const out = []
  const seen = (kind, what) => out.push([kind, String(what).replace(/\s+/g, ' ').trim().slice(0, 160)])
  // What of a thing is in sight: its box cut by every box above it that clips (a list that scrolls, a pill folded to
  // its icon). Read by its whole box, a row scrolled out of the sidebar's list "overlapped" the corner card and the
  // footer under the list, and the sandbox pill's folded "Back to my notes" sat "under the tabs" (13 Dec leads 18 to 20,
  // all out of sight in the frames).
  const inSight = (one) => {
    const r = one.getBoundingClientRect()
    let left = r.left, top = r.top, right = r.right, bottom = r.bottom
    for (let at = one.parentElement; at && at !== document.body; at = at.parentElement) {
      const s = getComputedStyle(at)
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue
      const c = at.getBoundingClientRect()
      if (s.overflowX !== 'visible') { left = Math.max(left, c.left); right = Math.min(right, c.right) }
      // A box with the round ↓ "More below" shows nothing in the strip it empties at its foot (main.css
      // [data-more-room]): a row passing there is out of sight, not under the ↓.
      const strip = at.hasAttribute('data-more-below-on') ? parseFloat(s.getPropertyValue('--mf-pill-clear')) || 0 : 0
      if (s.overflowY !== 'visible') { top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom - strip) }
    }
    return { left, top, right, bottom, width: right - left, height: bottom - top }
  }
  const shown = (one) => {
    const r = inSight(one)
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false
    const s = getComputedStyle(one)
    return s.visibility !== 'hidden' && Number(s.opacity) > 0.05
  }
  const name = (one) => (one.getAttribute('aria-label') || one.innerText || one.getAttribute('title') || one.tagName).trim().slice(0, 60)
  const inWords = (one) => !!one.closest('.tiptap, .ProseMirror, [contenteditable="true"], input, textarea')
  // Leaving things are on their way out: what fades away is not judged mid-fade.
  const leaving = (one) => { for (let at = one; at && at !== document.body; at = at.parentElement) if (Number(getComputedStyle(at).opacity) < 0.95) return true; return false }
  // An open menu, popover, dialog, tip or sheet is meant to lie over the page: what it covers is not a fault, and nothing
  // is judged while one is open over the rows. A drag or a hover light is the same.
  const over = '[role="menu"], [role="dialog"], [role="listbox"], [role="tooltip"], [data-radix-popper-content-wrapper], [data-state="open"][data-side], [data-tip], [data-dragging], .mf-hover-light'
  // Only a layer that floats (fixed or lifted out of the flow) counts: the sidebar's own list is a listbox too.
  const floats = (one) => { for (let at = one; at && at !== document.body; at = at.parentElement) if (/fixed|absolute/.test(getComputedStyle(at).position)) return true; return false }
  if ([...document.querySelectorAll(over)].some((one) => shown(one) && floats(one))) return out

  // Covered: a control whose middle is under something else (a switch over the capture bar, a ↓ over a row's words).
  const controls = [...document.querySelectorAll('button, a[href], [role="button"], [role="tab"], [role="menuitem"], input, textarea')].filter(shown)
  for (const one of controls.slice(0, 400)) {
    const r = inSight(one)
    const x = r.left + r.width / 2, y = r.top + r.height / 2
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
    const top = document.elementFromPoint(x, y)
    if (!top || one.contains(top) || top.contains(one) || leaving(one) || leaving(top)) continue
    if (getComputedStyle(top).pointerEvents === 'none') continue
    seen('covered', `“${name(one)}” is under “${name(top)}”`)
  }
  // Pressed against: two controls in a row closer than 2px, or overlapping.
  const boxes = controls.filter((one) => !leaving(one)).map((one) => [one, inSight(one)])
  for (let i = 0; i < boxes.length && i < 200; i++) for (let j = i + 1; j < boxes.length && j < 200; j++) {
    const [a, ra] = boxes[i], [b, rb] = boxes[j]
    if (a.contains(b) || b.contains(a)) continue
    // One drawn wholly inside the other (a tab's ✕ inside the tab) is a part of it, not an overlap.
    const inside = (x, y) => x.left >= y.left - 1 && x.right <= y.right + 1 && x.top >= y.top - 1 && x.bottom <= y.bottom + 1
    if (inside(ra, rb) || inside(rb, ra)) continue
    const overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top)
    if (overlapX > 4 && overlapY > 4) seen('overlap', `“${name(a)}” and “${name(b)}” overlap`)
  }
  // Cut off: words wider or taller than their box with no "…" to say so.
  for (const one of document.querySelectorAll('body *')) {
    if (inWords(one) || !one.childNodes.length || ![...one.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
    if (!shown(one) || leaving(one)) continue
    const s = getComputedStyle(one)
    const hides = s.overflow === 'hidden' || s.overflowX === 'hidden'
    if (hides && one.scrollWidth > one.clientWidth + 2 && s.textOverflow !== 'ellipsis') seen('cut off', `“${one.innerText.slice(0, 60)}” is cut off`)
  }
  // Words that should never show: a value that did not arrive, an em dash in the app's own words, grey loading bars.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(), k = 0; n && k < 20000; n = walker.nextNode(), k++) {
    const text = n.textContent
    if (!text.trim() || !n.parentElement || !shown(n.parentElement)) continue
    if (/\b(undefined|NaN|null)\b|\[object Object\]|Invalid Date/.test(text)) seen('broken words', text)
    if (text.includes('—') && !inWords(n.parentElement)) seen('em dash', text)
  }
  for (const one of document.querySelectorAll('[class*="skeleton"], .animate-pulse')) if (shown(one)) seen('grey loading bars', one.className)
  // Duplication: the same row twice in one list.
  for (const list of document.querySelectorAll('ul, ol, [role="list"], [role="listbox"], [role="menu"]')) {
    if (!shown(list) || inWords(list)) continue
    const said = [...list.children].filter(shown).map((one) => one.innerText.replace(/\s+/g, ' ').trim()).filter((t) => t.length > 3)
    const twice = said.filter((t, i) => said.indexOf(t) !== i)
    for (const t of new Set(twice)) seen('twice', `“${t.slice(0, 80)}” is listed twice`)
  }
  // No hand: something clickable with the arrow cursor.
  for (const one of controls.slice(0, 400)) {
    if (one.matches('input, textarea, [disabled], [aria-disabled="true"]')) continue
    // The open hand of a thing that is also carried (the ⋮⋮ grip, a calendar block) is a hand too: told as "the arrow"
    // it was a false lead (13 Dec, the grip). What it shows is said as it is.
    const cursor = getComputedStyle(one).cursor
    if (!/^(pointer|grab|grabbing)$/.test(cursor)) seen('no hand', `“${name(one)}” shows ${cursor === 'auto' || cursor === 'default' ? 'the arrow' : `the ${cursor} cursor`}, not the hand`)
  }
  return out
}
