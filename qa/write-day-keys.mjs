// A power user writes out their day on the keys, straight into Today's list (tasks-view.tsx writeKeys): a click
// under the list, three lines each ended with ↵, ⇥ makes a step of the task above, and ⌥↑ moves the line being written up
// a place among the day's tasks, so the task ↵ then makes lands there, not at the end.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/write-day-keys.mjs
import { checks, until } from './harness.mjs'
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
  // Scrolled down to the lines just written, with only the last subtasks of the day's three still drawn above them: the
  // three's paper keeps the column's sides, never drawn in to a subtask's (24 Dec). Only a long day has it in view.
  const one = (await v('tasks')).find((task) => task.title === 'Kappa one')
  const sides = await h.evaluate((id) => { const row = document.querySelector(`[data-task-row][data-id="${id}"]`)?.getBoundingClientRect(); return row && { left: row.left, right: row.right } }, one?.id)
  const bands = () => h.evaluate((row) => [...document.querySelectorAll('[data-three-band]')].map((band) => band.getBoundingClientRect()).filter((band) => row && band.height && band.bottom > 60)
    .map((band) => [Math.round(band.left - row.left), Math.round(band.right - row.right)]), sides)
  let paper = await bands()
  // A day so long that the three are out of sight: back up until their last subtasks show, as a person looking for them would.
  await h.mouse.move(650, 400)
  for (let n = 0; process.env.OWNER_SETUP && !paper.length && n < 12; n++) (await h.mouse.wheel(0, -100), await wait(200), (paper = await bands()))
  check("scrolled past the day's three, their paper keeps the column's sides", (paper.length > 0 || !process.env.OWNER_SETUP) && paper.every(([left, right]) => Math.abs(left) <= 4 && Math.abs(right) <= 4), `left and right of a task's row: ${JSON.stringify(paper)}`)
  // Out of the line: with Vim on (the owner's setup) the first Esc is Vim's, to normal mode, and the second leaves.
  for (let n = 0; n < 2 && await h.locator('[data-line-key="write"]').count(); n++) (await h.keyboard.press('Escape'), await wait(300))
  // Then a run picked on the keys (the owner, 19 Dec: "would be cool if shift+j or k selected too ... from notes to tasks"):
  // g g to the first task, ⇧J ⇧J ⇧K picks it and the one under it; ⌫ puts exactly those two in the Bin, ⌘Z brings
  // both back, and Esc lets a keyed pick go.
  const rows = () => h.evaluate(() => [...document.querySelectorAll('[data-page] [data-row][data-id]')].filter((one) => one.getBoundingClientRect().height > 0)
    .map((one) => ({ id: one.dataset.id, picked: one.hasAttribute('data-picked') })))
  // Each asked for by itself: a task's subtasks are not in the list of all tasks, and the first two rows may be a task and its first.
  const inBin = async (id) => (await v('task', id))?.status === 'dropped'
  const binned = async (ids) => (await Promise.all(ids.map(inBin))).filter(Boolean).length
  for (const key of ['g', 'g', 'Shift+J', 'Shift+J', 'Shift+K']) (await h.keyboard.press(key), await wait(250))
  const drawn = await rows()
  const picked = drawn.filter((one) => one.picked).map((one) => one.id)
  check('⇧J ⇧J ⇧K picks the first task and the one under it, no more', picked.length === 2 && picked[0] === drawn[0]?.id && picked[1] === drawn[1]?.id, JSON.stringify(drawn.slice(0, 4)))
  await h.keyboard.press('Backspace'); await wait(900)
  check('⌫ puts exactly the two picked in the Bin', picked.length === 2 && (await binned(picked)) === 2 && !!drawn[2] && !(await inBin(drawn[2].id)), JSON.stringify(picked))
  await h.keyboard.press('Meta+z'); await wait(1100)
  check('⌘Z brings both back', picked.length === 2 && (await binned(picked)) === 0, JSON.stringify(picked))
  await h.keyboard.press('Shift+J'); await wait(250)
  const keyed = (await rows()).filter((one) => one.picked).length
  await h.keyboard.press('Escape'); await wait(300)
  check('Esc lets a keyed pick go', keyed === 2 && !(await rows()).some((one) => one.picked), `${keyed} picked before Esc`)
  // ⌘T set to open a blank note (the owner, 21 Dec: "we should also allow it to just open/start a new page under
  // writing"): picked in Settings, typed in at once and kept in Writing. A second, left empty, waits in its tab while
  // another tab is looked at, and goes with it: Writing never fills with empty notes, and Back never opens nothing.
  const kept = async () => (await h.evaluate(() => window.api.captures.list())).filter((one) => one.status === 'filed')
  const tabs = () => h.evaluate(() => [...document.querySelectorAll('[data-tabs] [data-tab]')].map((one) => ({ key: one.dataset.tab, on: one.hasAttribute('data-tab-on') })))
  // The words in the note with the caret in it, line by line (never what the page draws among them); null with none.
  const LINES = "(() => { const ed = document.activeElement?.closest('.ProseMirror'); return ed ? [...ed.querySelectorAll(':scope > p')].map((one) => one.textContent).join('\\n').trim() : null })()"
  const writing = () => h.evaluate(LINES)
  const blankUp = async () => { for (let tries = 0; tries < 40 && (await writing()) !== ''; tries++) await wait(100) }
  await go('settings'); await wait(900)
  await h.locator('[data-page="settings"] input[placeholder="Search…"]').first().click(); await h.keyboard.type('blank note', { delay: 30 }); await wait(900)
  await h.locator('[data-start-page]').getByRole('button', { name: 'New note', exact: true }).click(); await wait(500)
  const before = await kept()
  await h.keyboard.press('Meta+t')
  await blankUp()
  // While it is typed in, no loader hangs over its words (the part under the note reading in put one there).
  const orbed = h.evaluate(() => new Promise((done) => {
    const until = performance.now() + 1600
    let over = false
    const look = () => { over ||= !!document.querySelector('[data-page-waiting]') && !!document.activeElement?.closest('.ProseMirror'); performance.now() < until ? requestAnimationFrame(look) : done(over) }
    look()
  }))
  await h.keyboard.type('Sigma line', { delay: 15 }); await wait(900)
  const typed = await writing()
  check('No “Opening…” over a new note while it is typed in', !(await orbed))
  const made = (await kept()).filter((one) => !before.some((was) => was.id === one.id))
  check('⌘T, set to “New note”, opens a blank note in Writing with the caret in it, and it is kept as typed', typed === 'Sigma line' && made.length === 1, JSON.stringify({ typed, made: made.map((one) => one.label ?? one.id) }))
  await h.keyboard.press('Meta+t')
  await blankUp()
  const blank = (await kept()).find((one) => ![...before, ...made].some((was) => was.id === one.id))
  await h.keyboard.press('Control+Shift+Tab'); await wait(2500)
  const waited = (await kept()).some((one) => one.id === blank?.id)
  await h.keyboard.press('Control+Tab'); await wait(700)
  const back = await writing()
  await h.keyboard.press('Control+w')
  await until(() => h.evaluate(async (id) => !(await window.api.captures.list()).some((one) => one.id === id), blank?.id))
  const after = await kept()
  check('A blank note waits in its tab while another tab is looked at, and is not kept once that tab closes empty; the one written in stays', !!blank && waited && back !== null && !after.some((one) => one.id === blank.id) && after.some((one) => one.id === made[0]?.id) && after.length === before.length + 1,
    JSON.stringify({ blank: blank?.id, waited, back, kept: `${before.length} to ${after.length}`, tabs: (await tabs()).length }))
  // Left for another page in the same tab: gone, and Back goes to the page before it.
  // Two pages no tab is open on: one that has a tab is gone to there, and the blank note rightly waits in its own (the
  // owner had opened Calendar in a tab since: 24 Dec).
  const named = await h.evaluate(() => [...document.querySelectorAll('[data-tabs] [data-tab]')].map((one) => one.dataset.dragTitle))
  const [first, second] = [['reading', 'Books'], ['calendar', 'Calendar'], ['map', 'Map'], ['questions', 'Questions'], ['queue', 'Reading queue']].filter(([, name]) => !named.includes(name)).map(([id]) => id)
  await go(first); await wait(900)
  await h.keyboard.press('Meta+n')
  await blankUp()
  await h.keyboard.press('Escape'); await go(second); await wait(2600)
  const left = (await kept()).length
  await h.keyboard.press('Meta+['); await wait(900)
  const page = await h.evaluate(() => [...document.querySelectorAll('[data-page]')].filter((one) => one.checkVisibility()).map((one) => one.dataset.page).join(', '))
  check('A note made with ⌘N and left empty for another page is gone, and Back goes past it to the page before', left === after.length && page.includes(first), JSON.stringify({ left, was: after.length, page, first, second }))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.message)
} finally {
  await c.close()
  done()
}
