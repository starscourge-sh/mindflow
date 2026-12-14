// The one look every long walk takes after each step (qa/long-run.mjs, qa/together-looks.mjs, qa/together-actions.mjs),
// so a step is held to the same basics whichever walk it is in (the coordinator, 12 Dec: "one shared basics check").
// On the open note, measured from the boxes on the screen:
//   - nothing drawn over the note's words: line numbers, the grip, margin notes and their source, the form head,
//     the property strip, the contents rail, the dictionary entry, and anything else found standing on a
//     line's first letter (boxes compared with what shows of the words' own lines; a line half scrolled out of the
//     page counts only for the part that shows; in the quiet room, what the page keeps under the room's sheet is noted)
//   - the controls floating at the pane's foot on pills of their own (Vim's chip, the count, “Top”, “New”) may cover
//     words scrolling under them, as the capture bar does, but never the line being written on or the word just typed
//     (`caretClear`)
//   - the words inside the page and the window, none cut off on the right
//   - one thing on the right edge says where you are: the scroll bar or the rail, never both, never more
//   - the form's “subject :” over the title it names
//   - with Vim on, its word says Insert while typing, in sight on its chip
//   - every menu, list and sheet closed once the step is over
//   - no page or console errors
//   - the editor still works: a word typed at the end shows, ⌘Z (Vim: u) takes it back, every other block unchanged
// A picture of each step goes to `shots` as <prefix>-NN-step.png (and -head.png, the note at its top).
// Only READS the app: the word typed and taken back is the one thing it does, as a person tries a page.

/** The open note's own editor: never the box's, a list row's preview, a one-line field or the first-screen sheet. */
export const ED = '[data-open] .tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain):not([data-first-screen])'

/**
 * `c`: the running app (qa/sandbox-lib.mjs). `check`: harness.mjs's. `middle`/`last`: words in the block to point at
 * a little way down and the block to type at the end of (by default a block a third of the way down and the last line
 * of words). `optional`: a step with no note open checks only what does not need one (menus, errors).
 */
export function basics(c, { check, shots = null, prefix = 'step', middle = null, last = null, optional = false } = {}) {
  const h = c.h
  const wait = (ms) => h.waitForTimeout(ms)
  let errorsSeen = c.errors.length
  let stepNo = 0

  /** Where everything stands, read from the boxes on the screen. */
  const geometry = () => h.evaluate((ED) => {
    const ed = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())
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
      'property strip': '[data-property-strip]',
      'contents rail': '.tiptap-toc',
      'dictionary entry': '[data-dictionary-entry]',
    }
    // Not here: the controls floating at the pane's foot on pills of their own (Vim's chip, the count, “Top”, “New”).
    // Words scroll under them as under the capture bar; the line being written on never may (caretClear).
    for (const [kind, sel] of Object.entries(kinds)) for (const el of pane.querySelectorAll(sel)) add(kind, el)
    for (const el of document.querySelectorAll('.tiptap-drag-handle')) add('grip', el)
    // Overlaps: an ornament's box over a word's by more than 2 px each way.
    const over = []
    for (const o of ornaments) for (const w of words) {
      const x = Math.min(o.r, w.r) - Math.max(o.l, w.l), y = Math.min(o.b, w.b) - Math.max(o.t, w.t)
      if (x > 2 && y > 2) { over.push(`${o.kind} "${o.text}" ${o.l}-${o.r}x${o.t}-${o.b} over "${w.text}" ${w.l}-${w.r}x${w.t}-${w.b}`); break }
    }
    // Anything else standing on a line's first letter (a sheet or panel left over the page), read from what is drawn
    // on top there. Clear of the page's head and foot, where the floating controls and a notice stand on their own.
    const pm = ed.editor?.view
    if (pm) pm.state.doc.descendants((node, pos) => {
      if (!node.isTextblock || !node.textContent.trim() || node.type.name === 'codeBlock') return true
      let at
      try { at = pm.coordsAtPos(pos + 1) } catch { return false }
      if (at.top < view.t + 60 || at.bottom > view.b - 120 || at.left < view.l || at.left > view.r) return false
      const top = document.elementFromPoint(at.left + 3, (at.top + at.bottom) / 2)
      if (!top || ed.contains(top) || top === room || top.closest('[data-sonner-toaster], [data-sonner-toast]')) return false
      over.push(`${top.tagName.toLowerCase()}.${String(top.className).split(' ').slice(0, 2).join('.')} over "${node.textContent.slice(0, 20)}"`)
      return false
    })
    // Cut off: words past the page's edge or the window's.
    const cut = words.filter((w) => w.r > view.r + 1 || w.l < view.l - 1).map((w) => `"${w.text}" ${w.l}-${w.r} (page ${Math.round(sb.left)}-${Math.round(sb.right)}, window ${innerWidth})`)
    // What says where you are: each box that scrolls the note with a bar of its own, and the rail.
    const bars = []
    for (let at = ed.parentElement; at && at !== document.documentElement; at = at.parentElement) {
      const cs = getComputedStyle(at)
      if (/(auto|scroll)/.test(cs.overflowY) && at.scrollHeight > at.clientHeight + 2 && cs.scrollbarWidth !== 'none') bars.push(`${at.tagName.toLowerCase()}.${[...at.classList].slice(0, 2).join('.')} ${Math.round(at.getBoundingClientRect().width)}w bar ${at.offsetWidth - at.clientWidth}px`)
    }
    // The form's “subject :” stands over the title it names.
    // The quiet room puts the head away with the rest of the page under its sheet (writing-room.tsx, data-room-shut).
    const label = room && !room.contains(pane.querySelector('[data-form-head]')) ? null : pane.querySelector('[data-form-head] [data-form-label]')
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
    // A note with no words yet has no subject: “subject :” is not printed over nothing (13 Dec, the long run's sheets).
    const bare = !!label && !title && !pane.querySelector('[data-page-title]') && shown(label) && Number(getComputedStyle(label).opacity) > 0.1
    // The rail lit down to where you read; “Lines” lists the headings and says nothing of where you are.
    const rail = [...pane.querySelectorAll('.tiptap-toc.mf-rail')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && shown(el) }).length
    // Vim's word, on its chip at the end of the note, stuck to the pane's foot while the words run on: in sight, and
    // what it says. The quiet room shows the words alone, chip and all put away (main.css [data-room]).
    const mode = (() => {
      if (room) return null
      const at = pane.querySelector('.tiptap-word-count [data-vim-status]')
      const chip = at?.closest('.tiptap-word-count')
      if (!at) return null
      // Off any picture while the page beside the column has room for it ("Normal" stood on a painting at the foot of a
      // note while the margin beside it was bare, 13 Dec, the long run): room is the chip's width and 16px either side,
      // past the line numbers' figures.
      const c = chip.getBoundingClientRect()
      const pictures = [...pane.querySelectorAll('.tiptap img, .tiptap video, .tiptap canvas, .tiptap figure')].map((one) => one.getBoundingClientRect())
        .filter((r) => Math.min(r.right, c.right) - Math.max(r.left, c.left) > 2 && Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) > 2)
      let picture = null
      if (pictures.length && shown(chip) && Number(getComputedStyle(chip).opacity) > 0.9) {
        const box = chip.closest('.haligtree-editor-content')?.getBoundingClientRect() ?? sb
        const column = pane.querySelector('.tiptap')?.getBoundingClientRect()
        const figures = [...pane.querySelectorAll('.mf-line')].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0)
        const edge = Math.min(column?.left ?? c.left, ...figures.map((r) => r.left))
        // The contents rail on the right takes its own room there.
        const rails = [...pane.querySelectorAll('.mf-rail')].filter((one) => shown(one)).map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0)
        const end = Math.min(box.right, ...rails.map((r) => r.left))
        const room = Math.max(edge - box.left, end - (column?.right ?? c.right))
        if (room >= c.width + 40) picture = `on a picture with ${Math.round(room)}px free beside the column`
      }
      return { text: at.textContent.trim(), shown: shown(chip) && Number(getComputedStyle(chip).opacity) > 0.9, picture }
    })()
    return { words: words.length, ornaments: ornaments.map((o) => o.kind).filter((k, i, all) => all.indexOf(k) === i), over, cut, bars, rail, form, bare, untitled: !title, mode, behind: [...new Set(behind)], label: !!label, page: { l: Math.round(sb.left), r: Math.round(sb.right) } }
  }, ED)

  /**
   * The line being written on and the word just typed (`typed`), against the controls floating at the pane's foot on
   * pills of their own: Vim's chip and the count (word-count.tsx), “Top” (ui.tsx), “New” (home.tsx). Words scrolling
   * by may pass under those; the line under the caret never may.
   */
  const caretClear = (typed = 'zebra') => h.evaluate(([ED, typed]) => {
    const ed = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())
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
    // The word just typed: the last one in the caret's block.
    const word = []
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
    let last = null
    for (let node; (node = walk.nextNode());) if (node.textContent.includes(typed)) last = node
    if (last) {
      const range = document.createRange()
      const at = last.textContent.lastIndexOf(typed)
      range.setStart(last, at); range.setEnd(last, at + typed.length)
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
    // When one stands on the line: where the chip's holder is held, and the box that holds it still (to say why).
    const why = (() => {
      if (!hits.length) return undefined
      const stick = pane.querySelector('[data-count-holder]')
      if (!stick) return 'no holder'
      let port = stick.parentElement
      while (port && port !== document.body && getComputedStyle(port).overflowX === 'visible' && getComputedStyle(port).overflowY === 'visible') port = port.parentElement
      const r = (el) => el ? `${Math.round(el.getBoundingClientRect().top)}-${Math.round(el.getBoundingClientRect().bottom)}` : '-'
      const cs = port && getComputedStyle(port)
      return `holder ${r(stick)} bottom:${getComputedStyle(stick).bottom}; block before it ${r(stick.previousElementSibling)}; editor ${r(ed)} pad ${getComputedStyle(ed).paddingBottom}; held by ${port?.tagName.toLowerCase()}.${String(port?.className).split(' ').slice(0, 2).join('.')} ${r(port)} overflow ${cs?.overflowX}/${cs?.overflowY} pad ${cs?.paddingBottom}`
    })()
    return { line, word: word.length, floats: floats.map(([kind]) => kind), hits, why }
  }, [ED, typed])

  /** Menus, lists and sheets still up (a tip or a notice is not one). */
  const stillOpen = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], .tiptap-slash-menu, .tiptap-block-menu, [data-search-sheet]')]
    // The welcome is a sheet of its own, the step's subject while it is up, not one left behind; a menu already
    // closing (data-state closed) is on its way out.
    .filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 4 && one.getAttribute('data-state') !== 'closed' && !one.closest('[data-intro], .mf-welcome'))
    .map((one) => `${one.getAttribute('role') ?? one.className.toString().split(' ')[0]}:${one.textContent.trim().slice(0, 40)}`))

  /** The note's scroller brought to `where` (0 = its top) or to the block holding `text`, at once, and held still. */
  const scrollTo = (where) => h.evaluate(async ([ED, where]) => {
    const ed = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())
    const scroller = ed.closest('.haligtree-editor-content')
    if (where === 0) { if (scroller) scroller.scrollTop = 0 } else {
      const kids = [...ed.children]
      const block = (typeof where === 'string' ? kids.find((one) => one.textContent.includes(where)) : null) ?? kids[Math.floor(kids.length / 3)] ?? ed.lastElementChild
      block?.scrollIntoView({ block: 'center', behavior: 'instant' })
    }
    for (let at = NaN, still = 0, n = 0; scroller && still < 3 && n < 60; n++) {
      await new Promise((done) => requestAnimationFrame(done))
      still = scroller.scrollTop === at ? still + 1 : 0
      at = scroller.scrollTop
    }
  }, [ED, where])

  const editorJSON = () => h.evaluate((ED) => JSON.stringify([...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.getJSON()), ED)
  const vimMode = () => h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())?.getAttribute('data-vim-mode'), ED)
  /** Page and console errors since the last look (a missing favicon or the form's autofill is the browser's own). */
  const freshErrors = () => {
    const fresh = c.errors.slice(errorsSeen).filter((one) => !/Autofill|favicon|net::ERR_FILE_NOT_FOUND/.test(one))
    errorsSeen = c.errors.length
    return fresh
  }

  /** The same look after every step. `types: false` for a step that leaves no note to write in. */
  const look = async (step, { types = true } = {}) => {
    stepNo++
    const name = `${String(stepNo).padStart(2, '0')} ${step}`
    const file = (more = '') => shots && h.screenshot({ path: `${shots}/${prefix}-${name.replace(/[^a-z0-9]+/gi, '-')}${more}.png` }).catch(() => {})
    // A beat after the step, so its own typing is its own ⌘Z step, not one with the word typed here.
    await wait(700)
    const open = await stillOpen()
    check(`${name}: every menu, list and sheet has closed`, open.length === 0, open.slice(0, 3).join(' | '))
    if (open.length) { for (let i = 0; i < 3 && (await stillOpen()).length; i++) { await h.keyboard.press('Escape'); await wait(150) } }
    const there = await h.evaluate((ED) => [...document.querySelectorAll(ED)].some((one) => one.checkVisibility()), ED)
    if (!there) {
      if (!optional) check(`${name}: the note is open`, false)
      const fresh = freshErrors()
      check(`${name}: no errors`, fresh.length === 0, fresh.slice(0, 2).join(' | '))
      return
    }
    // The head, as the note opens: scrolled right to its top (title, form, properties, the first words).
    // “subject :” fades back in over the title as it comes into sight (page-looks.tsx FormHead).
    await scrollTo(0); await wait(300)
    const head = await geometry()
    await file('-head')
    // A little way down, with the pointer on a line, so the grip shows.
    await scrollTo(middle)
    await h.evaluate((ED) => {
      const ed = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())
      const box = ed.closest('.haligtree-editor-content')?.getBoundingClientRect() ?? ed.getBoundingClientRect()
      const line = [...ed.querySelectorAll(':scope > p')].find((one) => { const r = one.getBoundingClientRect(); return r.height && r.top > box.top + 40 && r.bottom < box.bottom - 40 })
      line?.setAttribute('data-basics-hover', '')
    }, ED)
    const hover = h.locator('[data-basics-hover]').first()
    if (await hover.count()) { await hover.hover({ timeout: 2000 }).catch(() => {}); await hover.evaluate((one) => one.removeAttribute('data-basics-hover')).catch(() => {}) }
    await wait(250)
    const mid = await geometry()
    // Down at the end: the last line of words, a word typed there.
    let typed = { shown: false }, undone = false, vimSaid = null
    if (types) {
      const spot = await h.evaluate(async ([ED, last]) => {
        const ed = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())
        const kids = [...ed.children]
        const block = last ? kids.filter((one) => one.textContent.includes(last)).at(-1) : kids.filter((one) => /^(P|H[1-6])$/.test(one.tagName) && one.textContent.trim()).at(-1)
        if (!block) return null
        block.scrollIntoView({ block: 'center', behavior: 'instant' })
        const scroller = ed.closest('.haligtree-editor-content')
        for (let at = NaN, still = 0, n = 0; scroller && still < 3 && n < 60; n++) {
          await new Promise((done) => requestAnimationFrame(done))
          still = scroller.scrollTop === at ? still + 1 : 0
          at = scroller.scrollTop
        }
        // The end of its last plain words, never a mark the page draws after them (a card's icon opens the card beside)
        // nor anything a click opens (a #tag opens its page, a link its note): ↵ End then reaches the line's end.
        let text = null
        const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
        for (let node; (node = walk.nextNode());) if (node.textContent.trim() && !node.parentElement?.closest('[contenteditable="false"], a, [data-token], [data-note-hover], [data-date-word], .mf-page-link')) text = node
        if (!text) return null
        const range = document.createRange()
        range.selectNodeContents(text)
        const box = [...range.getClientRects()].filter((r) => r.width > 0).at(-1)
        return box ? { x: box.right - 2, y: (box.top + box.bottom) / 2 } : null
      }, [ED, last])
      await wait(200)
      const before = await editorJSON()
      if (spot) {
        await h.mouse.click(spot.x, spot.y); await wait(200)
        const vim = await vimMode()
        if (vim && /normal/i.test(vim)) await h.keyboard.press('Shift+A')
        else await h.keyboard.press('End')
        await h.keyboard.type(' zebra', { delay: 20 }); await wait(300)
        // With Vim on, its word says Insert while the words go in, in sight on its chip at the end of the note.
        if (vim && !(await h.locator('[data-room]').count())) { await wait(300); vimSaid = (await geometry()).mode }
        const clear = await caretClear('zebra')
        check(`${name}: the line being written on and the word just typed stand clear of Vim's chip, the count, “Top” and “New”`, !!clear.line && clear.hits.length === 0, `${clear.why ? `${clear.why} || ` : ''}${JSON.stringify({ ...clear, why: undefined }).slice(0, 400)}`)
        // The block it went into, wherever the page has put it (a long note draws its blocks as they come).
        typed = await h.evaluate((ED) => {
          const ed = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())
          if (!ed) return { text: 'no note on the screen any more', shown: false }
          const block = [...ed.children].filter((one) => one.textContent.includes('zebra')).at(-1)
          const box = block?.getBoundingClientRect()
          const page = ed.closest('.haligtree-editor-content')?.getBoundingClientRect() ?? ed.getBoundingClientRect()
          return { text: (block?.textContent ?? ed.lastElementChild?.textContent ?? '').slice(-60), shown: !!box && box.top >= page.top - 2 && box.bottom <= page.bottom + 2 && box.right <= innerWidth }
        }, ED)
        await file()
        const usedVim = !!(await vimMode())
        if (usedVim) { await h.keyboard.press('Escape'); await wait(100); await h.keyboard.press('u') } else await h.keyboard.press('Meta+z')
        await wait(400)
        undone = (await editorJSON()) === before
        // Vim's u takes the whole insert back however it was typed (vim-mode.ts). ⌘Z takes back what was typed in one
        // go, and a pause of half a second starts a new step, as in any editor: a busy Mac can pause between two keys
        // ("zeb" left behind). Then the first ⌘Z leaves a start of the word and a second takes the rest; anything else
        // (doubled words, a word left whole) is a broken undo.
        if (!undone && !usedVim) {
          const left = await h.evaluate((ED) => [...([...document.querySelectorAll(ED)].find((one) => one.checkVisibility())?.children ?? [])].map((one) => one.textContent.match(/ (z(?:e(?:b(?:r)?)?)?)$/)?.[1]).find(Boolean) ?? null, ED)
          if (left) {
            await h.keyboard.press('Meta+z'); await wait(400)
            undone = (await editorJSON()) === before
            console.log(`NOTE  ${name}: a pause while typing split the word at "${left}"; a second ⌘Z took the rest${undone ? '' : ' (and still not back)'}`)
          }
        }
        // Not back: say how. The word still there is a broken undo; the word gone but the note not as it was means
        // something else in the note changed meanwhile (a block that rewrites its own settings as it draws).
        if (!undone) {
          const after = await editorJSON()
          const at = [...before].findIndex((ch, i) => ch !== after[i])
          console.log(`NOTE  ${name}: not back after undo; zebra ${after.includes('zebra') ? 'still there' : 'gone'}; first difference: was …${before.slice(Math.max(0, at - 60), at + 80)}… now …${after.slice(Math.max(0, at - 60), at + 80)}…`)
        }
        if (vim) check(`${name}: Vim's word says Insert, in sight on its chip, off any picture while the margin has room, as the words go in`, vimSaid === null ? !!(await h.locator('[data-room]').count()) : vimSaid?.text === 'Insert' && vimSaid.shown && !vimSaid.picture, JSON.stringify(vimSaid))
      }
    }
    const bottom = await geometry()
    const over = [...new Set([...head.over, ...mid.over, ...bottom.over])]
    const cut = [...head.cut, ...mid.cut, ...bottom.cut]
    check(`${name}: nothing drawn over the words`, over.length === 0, over.slice(0, 3).join(' | ') || `${mid.words} word boxes; beside them ${mid.ornaments.join(', ')}`)
    check(`${name}: the words stay inside the page and the window`, cut.length === 0, cut.slice(0, 3).join(' | '))
    const says = mid.bars.length + (mid.rail ? 1 : 0)
    check(`${name}: one thing says where you are (a bar or the rail)`, says <= 1, `bars ${JSON.stringify(mid.bars)}, rail ${mid.rail}`)
    if (head.label && !head.untitled) check(`${name}: the form's “subject :” stands over the title it names`, !!head.form && Math.abs(head.form.label - head.form.title) <= 3, JSON.stringify(head.form))
    if (head.label && head.untitled) check(`${name}: no “subject :” printed over a note with no words`, !head.bare, 'the label shows over an empty note')
    const behind = [...new Set([...head.behind, ...mid.behind, ...bottom.behind])]
    if (behind.length) console.log(`NOTE  ${name}: under the quiet room's sheet, out of sight: ${behind.join(', ')}`)
    if (types) check(`${name}: a word typed at the end shows, and ⌘Z takes it back whole`, typed.shown && undone, `${JSON.stringify(typed).slice(0, 160)} undone ${undone}`)
    const fresh = freshErrors()
    check(`${name}: no errors`, fresh.length === 0, fresh.slice(0, 2).join(' | '))
    await h.mouse.move(5, 300)
  }

  /** Errors counted from now (a walk that starts the app again). */
  const fromNow = () => { errorsSeen = c.errors.length }
  return { look, geometry, caretClear, stillOpen, scrollTo, fromNow }
}
