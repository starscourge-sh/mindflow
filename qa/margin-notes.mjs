// A margin for notes of your own, and a note's own page width (items 109 and 108), walked as an everyday writer:
//   - writes three lines, asks for a note in the margin from the line's grip menu, types it, Enter
//   - the note stands in the margin column beside its block (left of the words, level with the block), the margin
//     look turns itself on, the grip stands at the margin's outer edge, never over a note
//   - the block is moved down: its note goes with it; a long note pushes the next one down, never over it
//   - a narrow window folds the note to a small mark; a click opens it, Esc/blur folds it back
//   - the note's menu has a row of three page widths at its top; Wide and Full glide (frames 40 ms apart), this note keeps it
//   QA_SHOTS=/some/folder for frames to read by eye (light and dark).
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/margin-notes.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 2000, height: 900 })
const { h, v } = c
const shots = process.env.QA_SHOTS
const wait = (ms) => h.waitForTimeout(ms)
const sel = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const shot = async (name) => shots && h.screenshot({ path: `${shots}/margin-${name}.png` })
const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const note = (text) => ({ type: 'paragraph', attrs: { margin: text }, content: [{ type: 'text', text: 'A line with its note.' }] })

const setDoc = (content) => h.evaluate(([sel, content]) => document.querySelector(sel).editor.chain().setContent({ type: 'doc', content }).run(), [sel, content])
const geometry = () => h.evaluate((sel) => {
  const page = document.querySelector(sel)
  const left = page.getBoundingClientRect().left
  const notes = [...page.querySelectorAll('[data-margin-note]')].map((one) => {
    const text = one.querySelector('.mf-margin-text')
    const box = text.getBoundingClientRect()
    const block = one.parentElement.getBoundingClientRect()
    const words = parseFloat(getComputedStyle(page).paddingLeft)
    return { shown: !!text.offsetParent, x: box.left - left, right: box.right - left, top: box.top, blockTop: block.top, wordsAt: words, text: text.textContent }
  })
  const grip = document.querySelector('.tiptap-drag-handle')
  const gripBox = grip && getComputedStyle(grip).visibility !== 'hidden' ? grip.getBoundingClientRect() : null
  return { notes, wide: !!getComputedStyle(page).getPropertyValue('--mf-margin-start'), gripLeft: gripBox ? gripBox.left - left : null, pane: !!document.querySelector('[data-pane][data-width]') }
}, sel)

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const id = await v('article:new')
  await v('item:save', id, { title: 'Margin walk', body: { type: 'doc', content: [p('The first line.'), p('The second line.'), p('The third line.')] } })
  await c.send('article', id); await wait(1500)

  // Ask for a note on the second line: hover it, open the grip's menu, "Margin note".
  const second = h.locator(`${sel} p`).nth(1)
  await second.hover(); await wait(300)
  await h.locator('.tiptap-drag-handle-grip').click(); await wait(400)
  const item = h.locator('[data-margin-note-line]')
  check('the grip menu offers “Margin note”', await item.count() === 1)
  await item.click(); await wait(600)
  const writing = await h.evaluate(() => !!document.activeElement?.closest('[data-margin-note] [data-words-field]'))
  check('the note is ready to write in at once (nothing to click)', writing)
  await h.keyboard.type('check the date', { delay: 20 })
  await h.keyboard.press('Enter'); await wait(700)
  const saved = await h.evaluate((sel) => document.querySelector(sel).editor.getJSON().content[1].attrs?.margin, sel)
  check('Enter keeps it on the block', saved === 'check the date', saved)
  const back = await h.evaluate((sel) => document.querySelector(sel).contains(document.activeElement), sel)
  check('and the caret is back in the writing', back)
  let g = await geometry()
  check('the margin look turned itself on: the column is drawn', g.wide)
  const n = g.notes[0]
  check('the note stands left of the words, in the column', n && n.shown && n.right < n.wordsAt - 8, JSON.stringify(n))
  check('and level with its block (within a line)', n && Math.abs(n.top - n.blockTop) < 14, JSON.stringify(n))
  await second.hover(); await wait(400)
  g = await geometry()
  check('the grip stands at the margin’s outer edge, left of the note', g.gripLeft !== null && g.gripLeft < g.notes[0].x, JSON.stringify(g))
  await shot('wide-light')

  // A long note pushes the next one down, never over it.
  await setDoc([
    { type: 'paragraph', attrs: { margin: 'a long thought that wraps over several lines of the margin and goes past its own block' }, content: [{ type: 'text', text: 'Short.' }] },
    { type: 'paragraph', attrs: { margin: 'the next one' }, content: [{ type: 'text', text: 'Also short.' }] }])
  await wait(500)
  g = await geometry()
  const [a, b] = await h.evaluate((sel) => [...document.querySelector(sel).querySelectorAll('[data-margin-note] .mf-margin-text')].map((one) => one.getBoundingClientRect()).map((r) => [r.top, r.bottom]), sel)
  check('a long note does not stand on the next one', b[0] >= a[1] - 1, JSON.stringify({ a, b }))
  await shot('stacked')

  // Moved with its block.
  await setDoc([p('One.'), note('mine'), p('Three.')])
  await wait(400)
  await h.evaluate((sel) => {
    const editor = document.querySelector(sel).editor
    const doc = editor.state.doc
    const [first, second] = [doc.child(0), doc.child(1)]
    // move the first block under the second: the note's block is now first
    editor.view.dispatch(editor.state.tr.delete(0, first.nodeSize).insert(second.nodeSize, first))
  }, sel)
  await wait(400)
  const order = await h.evaluate((sel) => [...document.querySelector(sel).querySelectorAll('[data-margin-note]')].map((one) => one.parentElement.textContent.slice(0, 18)), sel)
  check('its note went where its block went', order.length === 1 && /A line with it/.test(order[0]), order)

  // Page width from the note: its “⋯” › “Look”, Narrow · Wide · Full in words (the owner's menus, 19 Dec).
  await setDoc([p('Width walk.')])
  await h.locator('[data-note-head] button[aria-label="More"]').click(); await wait(400)
  await h.locator('[role=menu] [data-menu-line="Look"]').first().hover(); await wait(400)
  const row = h.locator('[data-menu-group="Page width"] [data-page-width-pick]')
  check('“Look” opens with Narrow, Wide and Full as words', JSON.stringify(await row.allInnerTexts()) === JSON.stringify(['Narrow', 'Wide', 'Full']))
  const widthOf = () => h.evaluate((sel) => Math.round(document.querySelector(sel).getBoundingClientRect().width), sel)
  const before = await widthOf()
  await shot('menu-width-row')
  await h.locator('[data-page-width-pick="wide"]').click()
  const frames = []
  for (let i = 0; i < 8; i++) { frames.push(await widthOf()); await wait(40) }
  const after = await widthOf()
  check('Wide glides (more than two different widths on the way)', new Set(frames).size > 2, frames.join(' '))
  check('and ends wider than it began', after > before, `${before} to ${after}`)
  const own = await h.evaluate((id) => window.api.haligtree('note:fields', 'captures', id).catch(() => null), id).catch(() => null)
  check('this note keeps it as its own', await h.evaluate(() => !!document.querySelector('[data-page-place][data-width="wide"]')))
  await h.keyboard.press('Escape'); await wait(300)

  // The owner (12 Dec: "i turned off margin and now this"): line numbers on, the margin put away from the note's
  // Look: the numbers stand left of the words again, never over them. They were measured with the margin's room.
  await v('settings:set', { lineNumbers: true })
  await setDoc([p('One line.'), p('Two lines.'), p('Three lines.')])
  await wait(700)
  const marginOn = () => h.evaluate(() => !!document.querySelector('[data-open][data-look-margin]'))
  check('the margin is on before it is put away (asked for by the note above)', await marginOn())
  // Put away as the owner did: the note's "…" › Look › Margin.
  await h.locator('[data-note-head] button[aria-label="More"]').click(); await wait(400)
  await h.locator('[role^="menuitem"]', { hasText: /^Look$/ }).first().hover(); await wait(400)
  await h.locator('[role^="menuitem"]', { hasText: /^Margin/ }).first().click(); await wait(900)
  check('“Margin” put it away', !(await marginOn()))
  const lined = await h.evaluate((sel) => {
    const page = document.querySelector(sel)
    const words = Math.min(...[...page.querySelectorAll(':scope > p')].map((one) => one.getBoundingClientRect().left))
    const numbers = [...document.querySelectorAll('[data-open] .mf-lines > *')].filter((one) => one.getBoundingClientRect().width > 0).map((one) => Math.round(one.getBoundingClientRect().right))
    return { words: Math.round(words), numbers }
  }, sel)
  await shot('margin-off-numbers')
  check('the margin put away: every line number stands left of the words, none over them', lined.numbers.length >= 3 && lined.numbers.every((right) => right <= lined.words), JSON.stringify(lined))
  await v('settings:set', { lineNumbers: false })

  // Too narrow for the margin: the note folds to a mark, a click opens it.
  await setDoc([p('One.'), note('mine')])
  await c.size(620, 800); await wait(900)
  g = await geometry()
  check('narrow: the note is a mark, not words', g.notes.length === 1 && !g.notes[0].shown, JSON.stringify(g.notes))
  await h.locator('.mf-margin-mark').click(); await wait(400)
  g = await geometry()
  check('a click on the mark opens the note', g.notes[0]?.shown && g.notes[0].text === 'mine', JSON.stringify(g.notes))
  await shot('narrow-open')
  await h.keyboard.press('Escape'); await wait(400)
  g = await geometry()
  check('Esc folds it back', !g.notes[0]?.shown)
} catch (error) {
  check('the walk ran to its end', false, error.message)
}
await c.close()
done()
