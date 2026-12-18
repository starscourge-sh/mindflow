// A power user writes out their day on the keys, straight into Today's list (tasks-view.tsx writeKeys): a click
// under the list, three lines each ended with ↵, ⇥ makes a step of the task above, and ⌥↑ moves the line being written up
// a place among the day's tasks, so the task ↵ then makes lands there, not at the end.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/write-day-keys.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v, go, errors } = c
const wait = (ms = 500) => h.waitForTimeout(ms)
// The day's rows in the order the list shows them, by their words.
const order = () => h.evaluate(() => [...document.querySelectorAll('[data-sortable-id]')].map((one) => (one.textContent ?? '').trim()))
const at = (list, words) => list.findIndex((one) => one.includes(words))
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await go('today'); await wait(1200)
  // A click under Today's list starts a line at its end ("Write out my day" is gone, item 297).
  await h.locator('[data-write-here]').first().click(); await wait(1000)
  for (const words of ['Kappa one', 'Kappa two']) { await h.keyboard.type(words, { delay: 15 }); await h.keyboard.press('Enter'); await wait(700) }
  // A step of "Kappa two", then out a level again with an empty ↵.
  await h.keyboard.press('Tab'); await wait(300)
  await h.keyboard.type('Kappa step', { delay: 15 }); await h.keyboard.press('Enter'); await wait(600)
  await h.keyboard.press('Enter'); await wait(500)
  const two = (await v('tasks')).find((one) => one.title === 'Kappa two')
  const step = (await v('tasks')).find((one) => one.title === 'Kappa step')
  check('⇥ made "Kappa step" a subtask of the task above', !!two && step?.stepOf === two.id, JSON.stringify(step ?? null))
  // The next line, moved up twice before it is made: it lands above "Kappa one".
  await h.keyboard.type('Kappa three', { delay: 15 }); await wait(200)
  await h.keyboard.press('Alt+ArrowUp'); await wait(400)
  await h.keyboard.press('Alt+ArrowUp'); await wait(400)
  const typing = await h.evaluate(() => { const ed = document.querySelector('[data-line-key="write"] .ProseMirror'); return { words: ed?.textContent ?? null, focused: !!ed?.contains(document.activeElement) } })
  check('⌥↑ keeps the words and the caret in the line', typing.words === 'Kappa three' && typing.focused, JSON.stringify(typing))
  await h.keyboard.press('Enter'); await wait(900)
  const list = await order()
  check('↵ after ⌥↑ ⌥↑ makes the task two places up, above "Kappa one"', at(list, 'Kappa three') >= 0 && at(list, 'Kappa three') < at(list, 'Kappa one') && at(list, 'Kappa one') < at(list, 'Kappa two'), list.filter((one) => one.includes('Kappa')).join(' | '))
  await h.keyboard.press('Escape'); await wait(300)
  // Then a run picked on the keys (the owner, 19 Dec: "would be cool if shift+j or k selected too ... from notes to tasks"):
  // g g to the first task, ⇧J ⇧J ⇧K picks it and the one under it; ⌫ puts exactly those two in the Bin, ⌘Z brings
  // both back, and Esc lets a keyed pick go.
  const rows = () => h.evaluate(() => [...document.querySelectorAll('[data-page] [data-row][data-id]')].filter((one) => one.getBoundingClientRect().height > 0)
    .map((one) => ({ id: one.dataset.id, picked: one.hasAttribute('data-picked') })))
  const open = async () => new Set((await v('tasks')).filter((one) => one.status === 'open').map((one) => one.id))
  for (const key of ['g', 'g', 'Shift+J', 'Shift+J', 'Shift+K']) (await h.keyboard.press(key), await wait(250))
  const drawn = await rows()
  const picked = drawn.filter((one) => one.picked).map((one) => one.id)
  check('⇧J ⇧J ⇧K picks the first task and the one under it, no more', picked.length === 2 && picked[0] === drawn[0]?.id && picked[1] === drawn[1]?.id, JSON.stringify(drawn.slice(0, 4)))
  await h.keyboard.press('Backspace'); await wait(900)
  const gone = await open()
  check('⌫ puts exactly the two picked in the Bin', picked.length === 2 && picked.every((id) => !gone.has(id)) && !!drawn[2] && gone.has(drawn[2].id), JSON.stringify(picked))
  await h.keyboard.press('Meta+z'); await wait(1100)
  const again = await open()
  check('⌘Z brings both back', picked.length === 2 && picked.every((id) => again.has(id)), JSON.stringify(picked))
  await h.keyboard.press('Shift+J'); await wait(250)
  const keyed = (await rows()).filter((one) => one.picked).length
  await h.keyboard.press('Escape'); await wait(300)
  check('Esc lets a keyed pick go', keyed === 2 && !(await rows()).some((one) => one.picked), `${keyed} picked before Esc`)
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.message)
} finally {
  await c.close()
  done()
}
