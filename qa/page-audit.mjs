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
      // [data-more-room]; a page's own scroller in a pane empties none, its foot is the pane's): a row passing there is
      // out of sight, not under the ↓.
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
    // What floats over a page's rows by design ("New", "Top", the round ↓ on the pane's one foot) covers them on purpose.
    if (top.closest('[data-floating], [data-new-float], [data-back-to-top]')) continue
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
  // Too many words (kind 16 in qa/reading-sheets.md; the owner, 13 Dec, on a task's "Focus so far": "looks like just
  // text vomit"): inside one small box (a card, a panel, a row) the same amount said twice ("1 h 4 min", then "1 h 4 min
  // of ~30 min planned"), or a panel that reads as a paragraph, over about 45 words of running text. Each told on the
  // smallest box it is true of, so a row inside a panel is not told again as the panel.
  // An island is a section, with or without its group's name (ui.tsx Island).
  const boxSel = 'section, [data-task-row], [role="listitem"], li, [data-card], [data-slot="card"], [data-island]'
  const boxesOf = [...document.querySelectorAll(boxSel)].filter((one) => !inWords(one) && shown(one) && !leaving(one)).slice(0, 600)
  const small = (one) => { const r = one.getBoundingClientRect(); return r.height < 420 && r.width < 760 }
  const named = (one) => (one.querySelector('h2, h3, [data-island-head], [data-title], [data-task-title]')?.innerText || one.getAttribute('data-group') || one.innerText).replace(/\s+/g, ' ').trim().slice(0, 40)
  // Words a person reads in the box, not the words of a note written in it or of a field.
  const textOf = (one) => {
    let said = ''
    const walk = document.createTreeWalker(one, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(), k = 0; n && k < 4000; n = walk.nextNode(), k++) if (n.parentElement && !inWords(n.parentElement) && shown(n.parentElement)) said += ` ${n.textContent}`
    return said.replace(/\s+/g, ' ')
  }
  const AMOUNT = /(?<![\d:.,])\d[\d,]*(?:\.\d+)?\s?(?:h(?:\s\d+\s?min)?|min|minutes?|hours?|notes?|cards?|words?|tasks?|sessions?|days?|subtasks?|%)(?![\p{L}\d])/giu
  const twiceIn = new Map()
  for (const one of boxesOf) {
    if (!small(one)) continue
    const amounts = (textOf(one).match(AMOUNT) ?? []).map((t) => t.replace(/\s+/g, ' ').toLowerCase())
    const twice = [...new Set(amounts.filter((t, i) => amounts.indexOf(t) !== i))]
    if (twice.length) twiceIn.set(one, twice)
  }
  for (const [one, twice] of twiceIn) for (const t of twice) {
    if ([...twiceIn].some(([other, also]) => other !== one && one.contains(other) && also.includes(t))) continue
    seen('said twice', `“${t}” twice in one box, “${named(one)}”`)
  }
  const wordy = new Map()
  for (const one of boxesOf) {
    if (!small(one)) continue
    // Running text: the words of its paragraphs, not of its rows, chips or buttons.
    const words = [...one.querySelectorAll('p')].filter((p) => !inWords(p) && shown(p) && !p.closest('button, [role="button"], li') ).reduce((sum, p) => sum + (p.innerText.match(/[\p{L}\d’']+/gu) ?? []).length, 0)
    if (words > 45) wordy.set(one, words)
  }
  for (const [one, words] of wordy) {
    if ([...wordy.keys()].some((other) => other !== one && one.contains(other))) continue
    seen('too many words', `${words} words of running text in one box, “${named(one)}”`)
  }
  // No icon: a menu line whose words no rule knows (menu-icon.tsx marks its blank), or a line with nothing drawn before
  // its words where most lines of its menu have a drawing (the owner, 18 Dec: "im getting tired of pointing this out").
  const ROW = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]'
  for (const blank of document.querySelectorAll('[data-menu-icon="missing"]')) {
    const row = blank.closest(ROW) ?? blank.parentElement
    if (row && shown(row)) seen('no icon', `“${name(row)}” has no icon`)
  }
  for (const menu of document.querySelectorAll('[role="menu"], [role="listbox"]')) {
    const rows = [...menu.querySelectorAll(ROW)].filter((one) => one.closest('[role="menu"], [role="listbox"]') === menu && shown(one))
    const drawn = (one) => !!one.querySelector('svg, img, canvas, [data-swatch], [data-menu-icon]:not([data-menu-icon="missing"])')
    if (rows.length < 3 || rows.filter(drawn).length < rows.length / 2) continue
    for (const one of rows) if (!drawn(one) && !one.querySelector('[data-menu-icon="missing"]')) seen('no icon', `“${name(one)}” has no icon, beside lines that do`)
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
