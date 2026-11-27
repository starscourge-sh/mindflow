// A person who finds the goal cards on their desktop too much, then wants them back (the desk's second stage, 12 Nov):
// Settings, “What comes back to you”, one choice “On your desk” where there were seven switches. Each tile shows its
// desk in small; picking one sets the desk at once and the tile chosen is read back from what the desk does.
//   1. The seven old rows are gone; one “On your desk” with Calm, Balanced and Present, Balanced chosen to start.
//   2. Present: the goal cards are always out (the goal beacon “always”), folded to pills in the day.
//   3. Calm, by the keys (arrow left twice from Present): no goal card is put on the desktop by itself.
//   4. Pointed at, Balanced's tile plays its card going away and back.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [SHOTS=<dir>] node qa/desk-level.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860 })
const { h, v } = c
h.setDefaultTimeout(10000)
const wait = (ms) => h.waitForTimeout(ms)
const shots = process.env.SHOTS
const chosen = () => h.getAttribute('[data-choices="On your desk"] [aria-checked="true"]', 'data-choice')
try {
  await v('settings:set', { sounds: false, hintRate: 0, goalBeacon: 'sometimes', goalTuck: false })
  await c.go('settings'); await h.click('[data-section="What comes back to you"]'); await wait(700)
  const row = h.locator('[data-choices="On your desk"]')
  await row.scrollIntoViewIfNeeded(); await wait(300)
  // The page's own words (the Settings view has no <main> of its own to wait on).
  const text = await h.evaluate(() => document.body.innerText)
  check('one choice in place of seven: no “Goal on screen”, “Tuck away” or “Peek out sometimes”', !/Goal on screen|Tuck away|Peek out sometimes/.test(text))
  check('three levels, Balanced to start', (await row.locator('[data-choice]').count()) === 3 && (await chosen()) === 'balanced')
  if (shots) await h.screenshot({ path: `${shots}/desk-balanced.png` })

  await row.locator('[data-choice="present"]').click(); await wait(400)
  let now = await v('settings')
  check('Present keeps the goal cards out, as pills in the day', now.goalBeacon === 'always' && now.goalTuck === true && (await chosen()) === 'present')

  await row.locator('[data-choice="present"]').focus()
  await h.keyboard.press('ArrowLeft'); await h.keyboard.press('ArrowLeft'); await wait(400)
  now = await v('settings')
  check('Calm by the keys: no goal card comes out by itself', now.goalBeacon === 'off' && (await chosen()) === 'calm')
  if (shots) await h.screenshot({ path: `${shots}/desk-calm.png` })

  const card = row.locator('[data-choice="balanced"] [data-preview-card="balanced"]')
  await row.locator('[data-choice="balanced"]').hover(); await wait(1300)
  const moving = await card.evaluate((one) => one.getAnimations().length > 0)
  check('pointed at, Balanced plays its card going and coming back', moving)
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close()
}
done()
