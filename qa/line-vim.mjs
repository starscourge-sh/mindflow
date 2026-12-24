// Today's task lines follow the Vim switch (day-line.tsx, as quick capture's Today rows do): with Vim on, a line being
// written opens ready to type, Escape while typing is Vim's (to normal mode, the line still in hand), Escape again
// leaves the line as ever; ↵ still makes the task. With Vim off, nothing changes.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/line-vim.mjs
import { checks, jumpsIn, paintedFrames } from './harness.mjs'
import { newWritingNote, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v, go } = c
const LINE = '[data-write-line] .ProseMirror'
const state = () => h.evaluate((sel) => { const ed = document.querySelector(sel); return { line: !!ed, focused: !!ed && ed.contains(document.activeElement) || document.activeElement === ed, mode: ed?.getAttribute('data-vim-mode') ?? null, words: ed?.textContent ?? null } }, LINE)
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  await h.evaluate(() => localStorage.setItem('vim', 'on'))
  await h.reload(); await h.waitForTimeout(2000)
  await go('today'); await h.waitForTimeout(1000)
  // A click under Today's list starts a line at its end ("Write out my day" is gone, item 297).
  await h.locator('[data-write-here]').first().click(); await h.waitForTimeout(1200)
  await h.keyboard.type('buy bread')
  const typing = await state()
  check('Vim on: the line opens ready to type', typing.words?.includes('buy bread') && /insert/i.test(typing.mode ?? ''), JSON.stringify(typing))
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  const normal = await state()
  check('Vim on: Escape while typing goes to normal mode, the line still in hand', normal.line && normal.focused && /normal/i.test(normal.mode ?? ''), JSON.stringify(normal))
  await h.keyboard.press('a'); await h.keyboard.type(' and milk'); await h.keyboard.press('Enter'); await h.waitForTimeout(800)
  const made = (await v('tasks')).some((one) => /buy bread and milk/.test(one.title))
  check('Vim on: a appends, and ↵ makes the task', made, String(made))
  await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  const left = await state()
  check('Vim on: Escape in normal mode leaves the line', !left.focused, JSON.stringify(left))

  // A power user on keys in a short note (the owner, 12 Dec: "why is 'j' not working but 'k' for up does?"): the
  // numbered room under its two lines is reached by j, ↓ and 3j, each line landed on made real; Vim's mode pill
  // stands at the end of the note's words, in sight, never down past the footer.
  const id = await h.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'the world is on fire' }] }, { type: 'paragraph' }] } }))
  await c.send('capture', id); await h.waitForTimeout(1800)
  // This note's own editor: on Today's page the day's writing line is an editor of the same kind, and was found first.
  const ED = `[data-document="capture-${id}"] .ProseMirror.haligtree-editor`
  const lines = () => h.evaluate((sel) => document.querySelector(sel)?.querySelectorAll(':scope > p').length ?? 0, ED)
  const last = h.locator(`${ED} > p`).last()
  const spot = await last.boundingBox()
  await h.mouse.click(spot.x + 20, spot.y + spot.height / 2); await h.waitForTimeout(300)
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  const before = await lines()
  await h.keyboard.press('j'); await h.waitForTimeout(300)
  const one = await lines()
  await h.keyboard.press('i'); await h.keyboard.press('ArrowDown'); await h.waitForTimeout(300)
  const two = await lines()
  await h.keyboard.press('Escape'); await h.keyboard.press('3'); await h.keyboard.press('j'); await h.waitForTimeout(300)
  const all = await lines()
  check('Vim on: j and ↓ from a short note\'s last line step into the numbered room, 3j to its last number and no further', before === 2 && one === 3 && two === 4 && all === 5, `${before} → j ${one} → ↓ ${two} → 3j ${all}`)
  await h.keyboard.press('i'); await h.waitForTimeout(200)
  const pill = await h.evaluate((sel) => {
    // The words end at the note's last block, not its box: a short note's box keeps room for writing under it.
    const words = [...(document.querySelector(sel)?.children ?? [])].filter((one) => !one.classList.contains('ProseMirror-widget')).at(-1)?.getBoundingClientRect()
    const pill = document.querySelector(sel)?.closest('[data-document]')?.querySelector('.tiptap-word-count')
    const box = pill?.getBoundingClientRect()
    const scroller = document.querySelector(sel)?.closest('.haligtree-editor-content')?.getBoundingClientRect()
    const foot = document.querySelector('[data-note-foot]:not(:empty)')?.getBoundingClientRect()
    return box ? { text: pill.textContent, shown: getComputedStyle(pill).opacity, top: Math.round(box.top), words: Math.round(words.bottom), scroller: Math.round(scroller.bottom), foot: foot ? Math.round(foot.top) : null } : null
  }, ED)
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/vim-pill.png` })
  check('Vim\'s mode pill is in sight just under the note\'s words, above any footer', !!pill && /Insert/.test(pill.text) && pill.shown === '1' && pill.top >= pill.words - 4 && pill.top <= pill.words + 24 && pill.top < pill.scroller && (pill.foot === null || pill.top < pill.foot), JSON.stringify(pill))

  // In the Margin look (its ⋯, “Look” ›) the notes' column stands left of the words: the pill stays under the words'
  // middle, where it had stood off to their left, under the middle of both.
  {
    // “Look” is a kept note's (19 Dec: an Inbox note's ⋯ says only where it goes), so one written in Writing.
    await c.size(1500, 900); await h.waitForTimeout(600)
    const kept = await newWritingNote(h, 'The margin holds', { delay: 10 })
    await h.keyboard.type('Two words here', { delay: 10 }); await h.waitForTimeout(900)
    const NOTE = `[data-open="${kept}"] .ProseMirror.haligtree-editor`
    await h.locator(`[data-open="${kept}"] [data-note-head] button[aria-label="More"], [data-note-head] button[aria-label="More"]:visible`).first().click(); await h.waitForTimeout(400)
    await h.locator('[data-menu-line="Look"]').last().hover(); await h.waitForTimeout(500)
    await h.locator('[data-menu-line="Margin"]').last().click(); await h.waitForTimeout(600)
    for (let n = 0; n < 2 && await h.locator('[role="menu"]').count(); n++) { await h.keyboard.press('Escape'); await h.waitForTimeout(250) }
    // The note's own last line: the thought bar under it is an editor too, and its line comes after.
    const at = await h.locator(NOTE).first().locator(':scope > p').last().boundingBox(); await h.mouse.click(at.x + 10, at.y + 8); await h.keyboard.press('i'); await h.waitForTimeout(700)
    const margin = await h.evaluate((sel) => {
      const ed = document.querySelector(sel), pads = getComputedStyle(ed), box = ed.getBoundingClientRect(), pill = ed.closest('[data-document]').querySelector('.tiptap-word-count')?.getBoundingClientRect()
      return { look: !!ed.closest('[data-look-margin]'), words: Math.round((box.left + parseFloat(pads.paddingLeft) + box.right - parseFloat(pads.paddingRight)) / 2), pill: pill && Math.round(pill.left + pill.width / 2) }
    }, NOTE)
    if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/vim-pill-margin.png` })
    check('In the Margin look the mode pill stands under the middle of the words', margin.look && !!margin.pill && Math.abs(margin.pill - margin.words) <= 2, JSON.stringify(margin))
    await c.size(1300, 860)
  }

  // An everyday user with line numbers on Relative and Vim on, through a note with another note shown in it, the Day
  // page and the Week page: each editor shows the parts of its kind (lib/editor-kinds.ts), and only those. The note is
  // numbered and keeps room for Vim's pill; the note shown inside it, the Day page and the Week page have no numbers,
  // no pill and no room for one. Each part was once switched page by page, and a fix to one page missed its twin (the
  // Week page's numbers, 12 Dec; the embed's own "Normal" pill and 40px of empty room under its words).
  await v('settings:set', { lineNumbers: true, relativeLineNumbers: true })
  const parts = (sel) => h.evaluate((sel) => [...document.querySelectorAll(sel)].map((pm) => {
    const wrap = pm.closest('.haligtree-editor-wrapper')
    const own = (part) => [...wrap.querySelectorAll(part)].filter((one) => one.closest('.haligtree-editor-wrapper') === wrap)
    return { numbers: own('.mf-lines .mf-line').filter((one) => one.offsetParent && one.textContent.trim()).length, pill: own('.tiptap-word-count').length, room: own('[data-count-room]').length }
  }), sel)
  const shown = await h.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'shown inside another note' }] }] } }))
  const host = await h.evaluate((shown) => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a note holding another' }] }, { type: 'noteEmbed', attrs: { id: shown, label: 'shown' } }] } }), shown)
  await c.send('capture', host); await h.waitForTimeout(1800)
  await h.locator(`[data-document="capture-${host}"] .ProseMirror.haligtree-editor > p`).first().click(); await h.waitForTimeout(400)
  const note = (await parts(`[data-document="capture-${host}"] .ProseMirror.haligtree-editor`))[0]
  await h.locator('.note-embed-body .ProseMirror').first().click(); await h.waitForTimeout(500)
  const embed = (await parts('.note-embed-body .ProseMirror'))[0]
  await go('day'); await h.waitForTimeout(1200)
  await h.locator('[data-day-write] .ProseMirror').first().click(); await h.waitForTimeout(500)
  const day = (await parts('[data-day-write] .ProseMirror'))[0]
  await go('weekpage'); await h.waitForTimeout(1400)
  // At the first line's start: its middle may be a link to a goal, which a click opens.
  await h.locator('[data-week-write] .ProseMirror').first().click({ position: { x: 12, y: 12 } }); await h.waitForTimeout(500)
  const week = (await parts('[data-week-write] .ProseMirror'))[0]
  const bare = (one) => !!one && one.numbers === 0 && one.pill === 0 && one.room === 0
  check('Line numbers on Relative and Vim on: a note is numbered with room for the pill; the note shown in it, the Day page and the Week page show none of those',
    !!note && note.numbers > 0 && note.room > 0 && bare(embed) && bare(day) && bare(week), JSON.stringify({ note, embed, day, week }))

  // A line kept, and opened from its link the moment it is: that line, never the note beside it in Writing (24 Dec).
  const kept = await v('gem:from', 'The unexamined life is not worth living.', { attribution: 'Socrates', medium: 'Apology' })
  await c.send('capture', kept); await h.waitForTimeout(1800)
  const opened = await h.evaluate(() => [...document.querySelectorAll('[data-open]')].filter((one) => one.offsetParent).map((one) => one.dataset.open))
  check('a line opened the moment it is kept is the one that opens', opened.includes(kept), JSON.stringify({ kept, opened }))
  // The band at a note's foot (what links to it) runs down to the page's own foot. It ended above the room kept for
  // Vim's pill, and above the thought bar's with Vim off, a bare strip under it (24 Dec).
  const linked = (await h.evaluate(() => window.api.captures.list())).find((one) => /^Tolkien wrote in a letter/.test(one.title || one.label || ''))?.id
  await c.send('capture', linked); await h.waitForTimeout(1800)
  const band = await h.evaluate((id) => {
    const foot = document.querySelector(`[data-open="${id}"] [data-note-foot]:not(:empty)`)
    return foot && { foot: Math.round(foot.getBoundingClientRect().bottom), page: Math.round(foot.closest('.haligtree-editor-content').getBoundingClientRect().bottom) }
  }, linked)
  check('Vim on: the band at a note\'s foot runs down to the page\'s own foot, no bare strip under it', !!band && Math.abs(band.foot - band.page) <= 1, JSON.stringify(band))

  // The same power user opens a long note, Relative numbers on (Vim turns them on): from the first frame it is
  // painted, no word and no line number steps sideways in one frame. Each painted frame is read (paintedFrames); a
  // gutter, aim bar or contents rail given its room a frame late moved every word beside it (hardening, 12 Dec).
  const long = await h.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'A long note' }] }, ...Array.from({ length: 118 }, (_, i) => (i % 30 === 0 ? { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: `Part ${i / 30 + 1}` }] } : { type: 'paragraph', content: [{ type: 'text', text: `line ${i + 2} of a long note, numbered from the caret` }] }))] } }))
  await go('today'); await h.waitForTimeout(800)
  const recording = paintedFrames(h, 36, `[data-document="capture-${long}"]`)
  await c.send('capture', long)
  const seen = await recording
  const sideways = jumpsIn(seen).filter((one) => Math.abs(one.dx) >= 1.5)
  check('Relative numbers: a long note opens with no word or number stepping sideways between painted frames', seen.some((one) => Object.keys(one.rows).length > 20) && sideways.length === 0, `${seen.length} frames; ${sideways.length} sideways steps: ${JSON.stringify(sideways.slice(0, 3))}`)

  // Writing in the middle of that long note, in Normal: Vim's word stays in sight, never on a letter (it sat on the
  // words in 8 walks, 13 Dec gate). Its end out of sight, it stands in the free margin beside the column; in a window
  // with no free margin it steps aside. Light and dark, wide and narrow.
  const LONG = `[data-document="capture-${long}"] .ProseMirror.haligtree-editor`
  await h.locator(`${LONG} > p`).nth(40).click(); await h.waitForTimeout(300)
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  const chipAt = () => h.evaluate((sel) => {
    const ed = document.querySelector(sel)
    const chip = ed?.closest('[data-document]')?.querySelector('.tiptap-word-count')
    if (!chip) return null
    const r = chip.getBoundingClientRect()
    const shown = Number(getComputedStyle(chip).opacity) > 0.5
    // Every line of the note's words in sight, as drawn: does any touch the chip?
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
    let on = ''
    for (let node = walker.nextNode(); node && !on; node = walker.nextNode()) {
      if (!node.textContent.trim() || chip.contains(node)) continue
      const range = document.createRange(); range.selectNodeContents(node)
      for (const line of range.getClientRects()) if (line.left < r.right && line.right > r.left && line.top < r.bottom && line.bottom > r.top) { on = node.textContent.slice(0, 30); break }
    }
    const gutter = [...document.querySelectorAll('.mf-line')].some((one) => { const b = one.getBoundingClientRect(); return b.width && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top })
    return { text: chip.textContent, shown, on, gutter, at: [Math.round(r.left), Math.round(r.top)], side: chip.getAttribute('data-aside') }
  }, LONG)
  // In Normal, the mode you rest in, no word is shown (the owner, 16 Dec: "hide the normal pill unless not in normal").
  const resting = await chipAt()
  check('Vim on, in Normal: no mode word is shown at the note\'s foot', !resting || !resting.shown || !/Normal/.test(resting.text), JSON.stringify(resting))
  // The letter under Normal's block still reads: the block behind it, the letter on top in the page's colour (the owner,
  // 16 Dec: "dont like that the letter under the cursor completely disappears").
  const block = await h.evaluate(() => { const one = document.querySelector('.ProseMirror:focus .vim-block-letter'); if (!one) return null; const look = getComputedStyle(one); return { letter: one.textContent, ink: look.webkitTextFillColor || look.color, behind: look.backgroundColor, caret: getComputedStyle(one.closest('.ProseMirror')).caretColor } })
  check('Vim on, in Normal: the letter under the block still shows, in another colour than the block, the browser\'s caret hidden', !!block && block.letter.length >= 1 && block.ink !== block.behind && !/rgba\(0, 0, 0, 0\)|transparent/.test(block.behind) && /rgba\(0, 0, 0, 0\)|transparent/.test(block.caret), JSON.stringify(block))
  await h.keyboard.press('i'); await h.waitForTimeout(300)
  for (const [w, hgt, name] of [[1300, 860, 'wide'], [760, 700, 'narrow']]) {
    await c.size(w, hgt)
    for (const tone of ['light', 'dark']) {
      await c.look(tone); await h.waitForTimeout(500)
      const chip = await chipAt()
      const roomy = name === 'wide'
      check(`Vim on, ${name} and ${tone}: in a long note's middle, "Insert" stays ${roomy ? 'in sight beside the words' : 'off the words'}, never on a letter`,
        !!chip && /Insert/.test(chip.text) && (!chip.shown || (!chip.on && !chip.gutter)) && (!roomy || chip.shown), JSON.stringify(chip))
    }
  }
  await h.keyboard.press('Escape')
  await c.look('light'); await c.size(1300, 860)

  // A word typed with a pause in it (a thought, or a busy Mac: "zeb" was left behind, 13 Dec gate): one u takes the
  // whole insert back, from A to Escape, as Vim does.
  const line40 = h.locator(`${LONG} > p`).nth(40)
  const was = await line40.textContent()
  await line40.click(); await h.waitForTimeout(200)
  await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  await h.keyboard.press('Shift+A'); await h.keyboard.type(' zeb', { delay: 20 }); await h.waitForTimeout(800)
  await h.keyboard.type('ra', { delay: 20 }); await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  const typedIn = await line40.textContent()
  await h.keyboard.press('u'); await h.waitForTimeout(400)
  const afterU = await line40.textContent()
  check('Vim on: a word typed with a pause in it, one u takes the whole of it back', typedIn === `${was} zebra` && afterU === was, JSON.stringify({ typedIn: typedIn.slice(-20), afterU: afterU.slice(-20) }))

  // The owner, 13 Dec: "yiw then putting cursor over another word then viw -> p does not work". On the same line:
  // A " otter puffin", yiw on puffin, b to otter, viwp, and otter gives way to puffin; one u puts otter back.
  await h.keyboard.press('Shift+A'); await h.keyboard.type(' otter puffin', { delay: 20 }); await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  for (const key of ['y', 'i', 'w', 'b', 'b', 'v', 'i', 'w', 'p']) { await h.keyboard.press(key); await h.waitForTimeout(60) }
  await h.waitForTimeout(400)
  const swapped = await line40.textContent()
  await h.keyboard.press('u'); await h.waitForTimeout(400)
  const undone = await line40.textContent()
  check('Vim on: yiw, then viwp over another word puts the yank in its place, and u takes it back', swapped === `${was} puffin puffin` && undone === `${was} otter puffin`, JSON.stringify({ swapped: swapped.slice(-24), undone: undone.slice(-24) }))

  // A power user on keys keeps Go in a code block (the owner, 12 Dec: "vim style indentation feature e.g '=='"):
  // `gg=G` sets the mis-indented function as gofmt lays it out, comments and all, and one `u` puts it back. Then
  // `2dd` takes two of its lines and `cc` empties one, never the block or the words after it.
  const messy = ['func main() {', '// this is a single line comment', '/* a block comment', '{ over two lines */', 'fmt.Println("hi")', '\t\tfor i := 0; i < 3; i++ {', '\tswitch i {', '\t\tcase 0:', '\tfmt.Println("zero")', '\t\t\tdefault:', 'fmt.Println("other")', '}', '\t}', '}'].join('\n')
  const gofmt = ['func main() {', '\t// this is a single line comment', '\t/* a block comment', '\t{ over two lines */', '\tfmt.Println("hi")', '\tfor i := 0; i < 3; i++ {', '\t\tswitch i {', '\t\tcase 0:', '\t\t\tfmt.Println("zero")', '\t\tdefault:', '\t\t\tfmt.Println("other")', '\t\t}', '\t}', '}'].join('\n')
  const goId = await h.evaluate((text) => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'codeBlock', attrs: { language: 'go' }, content: [{ type: 'text', text }] }, { type: 'paragraph', content: [{ type: 'text', text: 'after the code' }] }] } }), messy)
  await c.send('capture', goId); await h.waitForTimeout(1800)
  const GO = `[data-document="capture-${goId}"] .ProseMirror.haligtree-editor`
  const code = () => h.evaluate((sel) => {
    const doc = document.querySelector(sel)?.editor?.state.doc
    const blocks = []
    doc?.forEach((one) => blocks.push({ type: one.type.name, text: one.textContent }))
    return { code: blocks.find((one) => one.type === 'codeBlock')?.text ?? null, after: blocks.some((one) => one.text === 'after the code') }
  }, GO)
  const where = await h.locator(`${GO} pre`).first().boundingBox()
  await h.mouse.click(where.x + 40, where.y + where.height / 2); await h.waitForTimeout(300)
  await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  for (const key of ['g', 'g', '=', 'G']) await h.keyboard.press(key)
  await h.waitForTimeout(300)
  const tidied = await code()
  check('Vim on: gg=G in a Go code block sets each line as gofmt does', tidied.code === gofmt, JSON.stringify(tidied.code))
  await h.keyboard.press('u'); await h.waitForTimeout(300)
  const back = await code()
  check('Vim on: one u puts the whole re-indent back', back.code === messy, JSON.stringify(back.code))
  for (const key of ['g', 'g', 'j', '2', 'd', 'd', 'c', 'c', 'Escape']) await h.keyboard.press(key)
  await h.waitForTimeout(300)
  const cut = await code()
  const rows = cut.code?.split('\n') ?? []
  check('Vim on: 2dd in code takes two lines and cc empties one, never the block or the words after it', rows.length === 12 && rows[0] === 'func main() {' && !rows.includes('// this is a single line comment') && !rows.includes('/* a block comment') && rows.filter((one) => one === '').length === 1 && cut.after, JSON.stringify(cut))

  // A margin note keeps its place whether or not the caret is on its line (the owner, 16 Dec: "the margin note shifts
  // depending on whether you are on its corresponding line or not"): the caret line's band made that line the box the
  // note is placed in, and it stepped 17px right.
  await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  await h.keyboard.press('Meta+k'); await h.waitForTimeout(500)
  await h.keyboard.type('Michelangelo', { delay: 30 }); await h.waitForTimeout(900)
  await h.keyboard.press('Enter'); await h.waitForTimeout(2500)
  const noteAt = () => h.evaluate(() => { const one = document.querySelector('[data-open] [data-margin-note]'); if (!one) return null; const r = one.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top - one.parentElement.getBoundingClientRect().top), on: one.parentElement.classList.contains('vim-cursor-line') } })
  await h.evaluate(() => document.querySelector('[data-open] [data-margin-note]')?.parentElement.scrollIntoView({ block: 'center' })); await h.waitForTimeout(700)
  const noteSpot = await h.evaluate(() => { const b = document.querySelector('[data-open] [data-margin-note]')?.parentElement.getBoundingClientRect(); return b ? { x: b.left + 40, y: b.top + 8 } : null })
  const placed = []
  if (noteSpot) {
    await h.mouse.click(noteSpot.x, noteSpot.y); await h.waitForTimeout(400)
    placed.push(await noteAt())
    await h.keyboard.press('Escape'); await h.keyboard.press('k'); await h.keyboard.press('k'); await h.waitForTimeout(400)
    placed.push(await noteAt())
  }
  check('Vim on: a margin note stands in one place with the caret on its line and off it', placed.length === 2 && placed[0]?.on && !placed[1]?.on && placed[0].left === placed[1].left && placed[0].top === placed[1].top, JSON.stringify(placed))
} finally {
  await c.close()
}
done()
