// A writer who likes a keyboard's sound: turns on Typing sounds in Settings › Writing (the switch plays a word in it at
// once), sets 40 words to write today, writes a paragraph in a new note, and goes to Today, where the line has filled
// to the words written. Typing in the search field makes no typing sound. The window is muted (HALIGTREE_QA_AWAY): the
// sounds are read from the cues the page asked for, never heard.
//   qa/run-one.sh out-x typing-target [QA_SHOTS=dir]
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 860 })
const { h, v } = c
const SHOTS = process.env.QA_SHOTS
const wait = (ms) => h.waitForTimeout(ms)
const cued = () => h.evaluate(() => [...(window.haligtreeCued ?? [])])
const thocks = () => h.evaluate(() => window.haligtreeThocks?.asked ?? 0)

try {
  await v('settings:set', { sounds: true, writeTarget: 40 })
  // Settings shows one section at a time: Writing, from its list on the left.
  await c.go('settings')
  await wait(800)
  await h.click('[data-section="Writing"]')
  await wait(800)
  const row = h.locator('[role=switch][aria-label="Typing sounds"]')
  await row.scrollIntoViewIfNeeded()
  await row.click()
  await wait(1200)
  check('the switch, turned on, plays a word in the sound it makes', (await thocks()) >= 4, String(await thocks()))
  if (SHOTS) await c.both(join(SHOTS, 'typing-setting'))

  await h.locator('[data-new]').click()
  await wait(1200)
  const before = await thocks()
  const words = 'Spaced practice beats cramming because each return to an idea rebuilds it from memory and makes the trace a little stronger every time we reach for it again after a pause long enough to nearly forget it which is the whole point of the curve that Ebbinghaus drew'
  await h.keyboard.type(words, { delay: 25 })
  await wait(400)
  const typed = (await cued()).slice(-50)
  check('writing in a note: a thock for the keys, a deeper one for the space bar', typed.includes('thock:key') && typed.includes('thock:space'), JSON.stringify(typed.slice(-8)))
  check('...for every key, not one per burst', (await thocks()) - before >= words.length * 0.9, `${(await thocks()) - before} of ${words.length} keys`)
  await h.keyboard.press('Enter')
  await wait(1500)

  await c.go('today')
  await wait(1500)
  const line = h.locator('[data-write-target]')
  const said = await line.getAttribute('data-said').catch(() => null)
  check('Today shows the words written against the day\'s target, past it once written', /^\d+ words today, past your 40$/.test(said ?? ''), String(said))
  const bar = await line.locator('[role=progressbar]').getAttribute('aria-valuenow').catch(() => null)
  check('...and its line is full', Number(bar) === 100, String(bar))
  if (SHOTS) await c.both(join(SHOTS, 'typing-today'))

  // A field is not writing: searching makes no typing sound.
  await h.keyboard.press('Meta+k')
  await wait(500)
  const atSearch = await thocks()
  await h.keyboard.type('spaced', { delay: 30 })
  await wait(300)
  check('typing in search makes no typing sound', (await thocks()) === atSearch, `${(await thocks()) - atSearch} sounds`)
  await h.keyboard.press('Escape')
} catch (error) {
  check('ran', false, error.stack)
} finally {
  await c.close()
}
done()
