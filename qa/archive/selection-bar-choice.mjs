// The selection bar, as an everyday writer meets it (work-waiting part 5, 25 Nov):
//   1. One word picked in a paragraph ("Scaling"): no "Copy as picture" (a picture of its whole paragraph only puzzled).
//   2. Words picked in a code block: the code's own actions, each with its word: "Copy", "Copy as picture", "Ask about
//      this". "Copy as picture" copies the block, and nothing is drawn on the window while it is made (the picture is
//      drawn off screen): no picture frame ever shows inside the window.
//   3. Writing help (⌃⌘W's menu) opens from its button, on the side away from the picked words, never over them; its
//      keys are keycaps.
//   4. A right-click on the bar opens its checkmark menu ("Show on the bar"); unticking "Move out" takes it out of the bar
//      at once, the bar's "…" still offers it, and Settings keeps it.
//   5. Settings, Selection bar, where the bar is the control: Move out clicked there is hidden (faint, struck through) and
//      gone from the real bar but in its "…"; Gem dragged to the front stands first on the real bar; "Icons and text"
//      puts the words on the real bar's buttons; "Restore defaults" brings it all back.
// Never touches the clipboard: "Copy" is not pressed, and "Copy as picture" lands on main's stand-in pasteboard under QA.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [SHOTS=<dir>] node qa/selection-bar-choice.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
// Apple Intelligence stood in, so Writing help and "Ask about this" are offered (no words leave the app).
process.env.HALIGTREE_QA_CAPS ??= 'ai'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860 })
const { h, v } = c
h.setDefaultTimeout(10000)
const wait = (ms) => h.waitForTimeout(ms)
const shots = process.env.SHOTS
const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })
const body = { type: 'doc', content: [
  p('Notes on the talk.'), ...Array.from({ length: 9 }, (_, n) => p(`Line ${n + 1} of what came first, kept so the words below sit mid-window.`)), p('Before the break we looked at the first ideas.'), p('Scaling is where it went wrong, and the room went quiet for a while after that.'),
  { type: 'codeBlock', attrs: { language: null }, content: [{ type: 'text', text: 'const total = rows.reduce((sum, row) => sum + row.count, 0)\nconsole.log(total)' }] },
  p('The end.')
] }
const ED = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const pick = (start, length) => h.evaluate(({ ED, start, length }) => {
  const ed = document.querySelector(ED).editor
  let from = 0
  ed.state.doc.descendants((node, pos) => void (node.isText && node.text.startsWith(start) && (from = pos)))
  ed.chain().focus().setTextSelection({ from, to: from + length }).run()
}, { ED, start, length })
const shown = (selector) => h.evaluate((selector) => [...document.querySelectorAll(selector)].some((one) => one.getClientRects().length > 0), selector)
try {
  await v('settings:set', { sounds: false, hintRate: 0, selectionBarHidden: [] })
  const id = await v('article:new')
  await v('item:save', id, { title: 'The talk', body })
  await c.send('article', id); await wait(1500)

  // 1. One word in a paragraph.
  await pick('Scaling', 'Scaling'.length); await wait(700)
  check('one word picked: the bar is up', await shown('[data-selection-bar]'))
  check('one word picked in a paragraph: no "Copy as picture"', !(await shown('[data-selection-bar] [data-copy-image]')))

  // 2. Words in a code block.
  await pick('const total', 'const total'.length); await wait(700)
  const said = await h.evaluate(() => [...document.querySelectorAll('[data-selection-bar] button')].filter((one) => one.getClientRects().length).map((one) => one.textContent.trim()))
  check('code picked: "Copy", "Copy as picture" and "Ask about this", each in words', ['Copy', 'Copy as picture', 'Ask about this'].every((word) => said.includes(word)), JSON.stringify(said))
  if (shots) await h.screenshot({ path: `${shots}/code-bar.png` })
  // Any picture frame drawn inside the window while it is made is a flash the person sees.
  await h.evaluate(() => {
    window.__flashed = 0
    new MutationObserver(() => {
      for (const one of document.querySelectorAll('[data-picture-frame]')) {
        const box = one.getBoundingClientRect()
        if (getComputedStyle(one).visibility !== 'hidden' && box.right > 0 && box.left < innerWidth && box.bottom > 0 && box.top < innerHeight) window.__flashed++
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true })
  })
  await h.click('[data-selection-bar] [data-copy-image]')
  const toast = await h.waitForFunction(() => /Copied the block as a picture/.test(document.body.innerText), null, { timeout: 15000 }).then(() => true, () => false)
  check('"Copy as picture" copies the block, said in a notice', toast)
  check('nothing flashes on the window while the picture is made', (await h.evaluate(() => window.__flashed)) === 0, String(await h.evaluate(() => window.__flashed)))

  // 3. Writing help opens from its button, clear of the words.
  await pick('Before the break', 'Before the break we looked'.length); await wait(700)
  await h.click('[data-selection-bar] button[aria-label="Writing help"]'); await wait(400)
  const place = await h.evaluate(() => {
    const button = document.querySelector('[data-selection-bar] button[aria-label="Writing help"]').getBoundingClientRect()
    const menu = document.querySelector('[role=menu][aria-label="Writing help"]').getBoundingClientRect()
    const words = getSelection().getRangeAt(0).getBoundingClientRect()
    const overlaps = menu.left < words.right && menu.right > words.left && menu.top < words.bottom && menu.bottom > words.top
    const gap = menu.bottom <= button.top + 1 ? button.top - menu.bottom : menu.top - button.bottom
    const keycaps = document.querySelectorAll('[role=menu][aria-label="Writing help"] [data-help] [data-slot=kbd], [role=menu][aria-label="Writing help"] [data-help] kbd').length
    const rows = document.querySelectorAll('[role=menu][aria-label="Writing help"] [data-help]').length
    return { overlaps, gap: Math.round(gap), keycaps, rows }
  })
  check('Writing help opens from its button (no more than 10px from it)', place.gap >= 0 && place.gap <= 10, JSON.stringify(place))
  check('Writing help never lies over the picked words', !place.overlaps, JSON.stringify(place))
  check('Writing help shows its keys as keycaps', place.rows > 0 && place.keycaps === place.rows, JSON.stringify(place))
  if (shots) await h.screenshot({ path: `${shots}/writing-help.png` })
  await h.keyboard.press('Escape'); await wait(300)

  // 4. Right-click the bar, switch off "Move out".
  await pick('Before the break', 'Before the break we looked'.length); await wait(700)
  await h.click('[data-selection-bar]', { button: 'right', position: { x: 6, y: 6 } }); await wait(400)
  check('a right-click on the bar opens its checkmark menu', await shown('[data-bar-customize] [role=menuitemcheckbox]'))
  check('Move out is on the bar to start with, ticked', (await shown('[data-selection-bar] [data-turn-into-page]')) && (await h.getAttribute('[data-bar-choice="move"]', 'aria-checked')) === 'true')
  await h.click('[data-bar-customize] [data-bar-choice="move"]'); await wait(250)
  check('unticked, Move out leaves the bar at once, the bar still up', !(await shown('[data-selection-bar] [data-turn-into-page]')) && (await shown('[data-selection-bar]')))
  if (shots) await h.screenshot({ path: `${shots}/customize.png` })
  await h.keyboard.press('Escape'); await wait(300)
  check('Settings keeps it switched off', ((await v('settings')).selectionBarHidden ?? []).includes('move'))
  await pick('Before the break', 'Before the break we looked'.length); await wait(700)
  await h.click('[data-selection-bar] button[aria-label="More on the bar"]'); await wait(300)
  check('the bar\'s "…" still offers Move out', await shown('[data-bar-use="move"]'))
  await h.keyboard.press('Escape'); await wait(300)

  // 5. Settings, Selection bar: the bar is the control.
  await v('settings:set', { selectionBarHidden: [], selectionBarOrder: [], barWords: false })
  await c.go('settings'); await h.click('[data-section="Appearance"]'); await wait(700)
  await h.locator('[data-bar-live]').scrollIntoViewIfNeeded(); await wait(300)
  await h.click('[data-bar-live-button="move"]'); await wait(300)
  check('clicked in Settings, Move out is hidden: it stays in its place, faint', (await h.getAttribute('[data-bar-live-button="move"]', 'aria-pressed')) === 'false' && ((await v('settings')).selectionBarHidden ?? []).includes('move'))
  if (shots) await h.screenshot({ path: `${shots}/settings-bar.png` })
  // Gem carried to the front of the bar.
  const at = (id) => h.locator(`[data-bar-live-button="${id}"]`).boundingBox()
  const gem = await at('gem'), bold = await at('bold')
  await h.mouse.move(gem.x + gem.width / 2, gem.y + gem.height / 2); await h.mouse.down()
  for (let step = 1; step <= 12; step++) { await h.mouse.move(gem.x + gem.width / 2 + (bold.x - 6 - gem.x - gem.width / 2) * step / 12, gem.y + gem.height / 2); await wait(30) }
  await h.mouse.up(); await wait(700)
  check('Gem dragged to the front is first in Settings\' bar', ((await v('settings')).selectionBarOrder ?? [])[0] === 'gem', JSON.stringify((await v('settings')).selectionBarOrder))
  await h.click('[data-choices="Buttons show"] [data-choice="words"]'); await wait(300)
  check('"Icons and text" chosen', (await v('settings')).barWords === true)
  // The real bar, over words in the note.
  await c.send('article', id); await wait(1200)
  await pick('Before the break', 'Before the break we looked'.length); await wait(700)
  const bar = await h.evaluate(() => {
    const shownOnes = [...document.querySelectorAll('[data-selection-bar] button')].filter((one) => one.getClientRects().length)
    const left = (one) => one.getBoundingClientRect().left
    const gem = shownOnes.find((one) => one.matches('[aria-label="Keep as"]')), bold = shownOnes.find((one) => one.matches('[aria-label="Bold"]'))
    const sync = shownOnes.some((one) => one.matches('[data-turn-into-page]'))
    const words = [...document.querySelectorAll('[data-selection-bar] .tiptap-button-text')].filter((one) => one.getClientRects().length).map((one) => one.textContent.trim())
    return { gemFirst: !!gem && !!bold && left(gem) < left(bold), sync, words }
  })
  check('the real bar: “Keep as…” stands first', bar.words[0] === 'Keep as…', JSON.stringify(bar))
  check('the real bar: Move out is gone from it', !bar.sync)
  check('the real bar: its buttons carry their words ("Task" among them; "Move out" was hidden above)', bar.words.includes('Task'), JSON.stringify(bar.words))
  if (shots) await h.screenshot({ path: `${shots}/real-bar-ordered.png` })
  await h.click('[data-selection-bar] button[aria-label="More on the bar"]'); await wait(300)
  check('Move out is in the real bar\'s "…"', await shown('[data-bar-use="move"]'))
  await h.keyboard.press('Escape'); await wait(300)
  await c.go('settings'); await h.click('[data-section="Appearance"]'); await wait(700)
  await h.locator('[data-bar-restore]').scrollIntoViewIfNeeded(); await h.click('[data-bar-restore]'); await wait(400)
  const back = await v('settings')
  check('"Restore defaults": every button shown, in the usual order', !(back.selectionBarHidden ?? []).length && !(back.selectionBarOrder ?? []).length)
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await v('settings:set', { selectionBarHidden: [], selectionBarOrder: [], barWords: false }).catch(() => {})
  await c.close?.()
}
done()
