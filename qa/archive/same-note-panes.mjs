// One note open in two panes side by side looks the same in both (item 21, the owner, 7 Dec, "A foolish consistency is
// the hobgoblin..." in two panes: the left numbered the line under the title "1" again, the right "2"). A power user on
// keys, with Vim's relative line numbers on, opens a note beside itself: only the pane with the keys counts out from its
// caret; the pane behind shows each line's own number. ⌃H takes the keys to the left pane and the two swap, at once.
// (The other half of the item, Hal AI's "A shorter name" asked once for both panes, needs the Mac's model: not run here.)
//   qa/run-one.sh out-gate same-note-panes QA_SHOTS=/tmp/shots
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1500, height: 900 })
const { h, v, send } = c
const wait = (ms) => h.waitForTimeout(ms)
const SHOTS = process.env.QA_SHOTS
try {
  await v('settings:set', { sounds: false, hintRate: 0, lineNumbers: true, relativeLineNumbers: true })
  const lines = ['A foolish consistency', 'is the hobgoblin of little minds,', 'adored by little statesmen', 'and philosophers and divines.', 'Emerson, Self-Reliance, 1841.']
  const id = await h.evaluate((lines) => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) } }), lines)
  await send('capture', id)
  await h.locator('[data-pane] .tiptap.ProseMirror').first().waitFor({ timeout: 10000 })
  await wait(1200)
  // Beside itself, as "Open to the side" does from a row's menu.
  await h.evaluate((id) => window.dispatchEvent(new CustomEvent('haligtree:aside', { detail: { type: 'capture', id } })), id)
  await h.waitForFunction(() => document.querySelectorAll('[data-pane] .tiptap.ProseMirror .mf-lines, [data-pane] .mf-lines').length >= 2, null, { timeout: 10000 }).catch(() => {})
  await wait(1200)
  // Each pane's numbers, top to bottom, and whether it has the keys.
  const read = () => h.evaluate(() => [...document.querySelectorAll('[data-split-area] [data-pane]')].map((pane) => ({
    front: pane.hasAttribute('data-pane-front'),
    numbers: [...pane.querySelectorAll('.mf-lines .mf-line')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((one) => one.textContent),
  })))
  const own = (numbers) => numbers.length >= 5 && numbers.slice(0, 5).every((n, i) => n === String(i + 1))
  // Relative: one line, the caret's, says its own number; the rest count out from it, so the series is not 1, 2, 3 ...
  const counted = (numbers) => numbers.length >= 5 && !own(numbers)

  const first = await read()
  console.log('note  panes:', JSON.stringify(first))
  check('the note is open in two panes', first.length === 2 && first.every((one) => one.numbers.length >= 5), JSON.stringify(first))
  // Put the caret on the title in the pane in front, so its counting shows (the owner's two "1"s were this).
  await h.locator('[data-pane][data-pane-front] .tiptap.ProseMirror p').first().click(); await wait(400)
  const now = await read()
  const front = now.find((one) => one.front)
  const back = now.find((one) => !one.front)
  check('the pane in front counts out from its caret', !!front && counted(front.numbers), JSON.stringify(front))
  check('the pane behind shows each line\'s own number, 1 to 5', !!back && own(back.numbers), JSON.stringify(back))
  if (SHOTS) await h.screenshot({ path: `${SHOTS}/same-note-panes.png` })

  // ⌃H, ⌃L: the keys go to the other pane, and the numbers follow them with no click in the note.
  const wasFront = now.findIndex((one) => one.front)
  await h.keyboard.press(wasFront === 1 ? 'Control+h' : 'Control+l'); await wait(500)
  const swapped = await read()
  check('the keys moved to the other pane', swapped.findIndex((one) => one.front) === 1 - wasFront, JSON.stringify(swapped))
  check('now that pane counts, and the one left behind shows each line\'s own number', counted(swapped.find((one) => one.front)?.numbers ?? []) && own(swapped.find((one) => !one.front)?.numbers ?? []), JSON.stringify(swapped))
  if (SHOTS) await h.screenshot({ path: `${SHOTS}/same-note-panes-swapped.png` })
} catch (error) {
  check('the journey ran to the end', false, String(error).slice(0, 300))
} finally {
  await c.close()
}
done()
