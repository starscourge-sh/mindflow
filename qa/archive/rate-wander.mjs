// The Obsidian CEO's habits, walked by an everyday user: rate a page 1 to 7 from its header (the gauge says "6/7"
// once rated, Undo takes it back), find it on "Everything rated" under "6 Very good for me"; press ⌥⌘J for a random
// note and follow its link; answer one of the Year page's forty questions and see the count go up.
// Light and dark frames under QA_SHOTS.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/rate-wander.mjs
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1320, height: 820 })
const { h, v, errors } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && h.screenshot({ path: `${shots}/rate-${name}.png` })
const toastText = () => h.evaluate(() => [...document.querySelectorAll('[role="status"][aria-live]')].map((one) => one.textContent).join(' | '))
const toastAction = (label) => h.evaluate((label) => { const button = [...document.querySelectorAll('[role="status"][aria-live] button')].find((one) => one.textContent.includes(label)); button?.click(); return !!button }, label)

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const id = await v('article:new')
  await v('item:save', id, { title: 'Meditations, book two', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Begin the morning by saying to thyself.' }] }] } })
  await c.send('article', id); await wait(1400)

  // 1. Rate it from the header: the gauge, then 6.
  const gauge = h.locator('[data-open] [data-rate-it]').first()
  check('the note header has a rating gauge, unrated', (await gauge.count()) === 1 && (await gauge.getAttribute('data-rate-it')) === '')
  await gauge.click(); await wait(400)
  for (const name of ['light', 'dark']) { await c.look(name); await wait(200); await shot(`popover-${name}`) }
  await c.look('light')
  await h.click('[role="radiogroup"][aria-label="Rate it"] [data-score="6"]'); await wait(700)
  check('rated 6: the gauge says 6/7, the notice says what 6 means', (await gauge.textContent()) === '6/7' && /Rated 6 of 7: very good for me/.test(await toastText()), `${await gauge.textContent()} | ${await toastText()}`)
  for (const name of ['light', 'dark']) { await c.look(name); await wait(200); await shot(`header-${name}`) }
  await c.look('light')

  // 2. "Everything rated" from the gauge's own menu: the page lists it under its score.
  await gauge.click(); await wait(400)
  await h.click('[data-everything-rated]'); await wait(1200)
  const rated = await h.evaluate(() => [...document.querySelectorAll('[data-rated-score]')].map((one) => ({ score: one.getAttribute('data-rated-score'), head: one.querySelector('h2')?.textContent, rows: [...one.querySelectorAll('[data-row]')].map((row) => row.textContent) })))
  check('"Everything rated" lists it under "6 Very good for me"', rated.some((one) => one.score === '6' && /Very good for me/.test(one.head) && one.rows.some((row) => /Meditations, book two/.test(row))), JSON.stringify(rated))
  for (const name of ['light', 'dark']) { await c.look(name); await wait(200); await shot(`page-${name}`) }
  await c.look('light')
  await h.locator('[data-rated] [data-row]', { hasText: 'Meditations' }).click(); await wait(1200)
  check('a row opens its note', await h.evaluate((id) => !!document.querySelector(`[data-open="${id}"]`), id))

  // 3. ⌥⌘J: a random note, said by its notice, with the way on.
  await h.keyboard.press('Escape'); await wait(200)
  await h.keyboard.press('Meta+Alt+j'); await wait(1600)
  const said = await toastText()
  check('⌥⌘J opens a random note and says which', /A random note: “/.test(said) && (await h.locator('[data-open]').count()) > 0, said)
  if (/Follow a link/.test(said)) {
    await toastAction('Follow a link'); await wait(1600)
    check('"Follow a link" goes on to a note it links to', /Followed a link to “/.test(await toastText()), await toastText())
  } else check('a note that links nowhere offers "Another"', /Another/.test(said), said)

  // 4. The Year page: forty questions, ten at a time; one answered counts.
  await c.go('yearpage'); await wait(1200)
  const before = await h.evaluate(() => document.querySelector('[data-year-answered]')?.textContent ?? '')
  check('the Year page asks its forty questions, ten at a time', (await h.locator('[data-year-questions] [contenteditable="true"]').count()) === 10 && /none answered yet|of 40 answered/.test(before), before)
  await h.locator('[data-year-questions] [contenteditable="true"]').first().click()
  await h.keyboard.type('Reading Seneca every morning', { delay: 8 }); await h.keyboard.press('Tab'); await wait(900)
  const after = await h.evaluate(() => document.querySelector('[data-year-answered]')?.textContent ?? '')
  check('an answer kept counts: "1 of 40 answered"', /1 of 40 answered/.test(after), after)
  for (const name of ['light', 'dark']) { await c.look(name); await h.evaluate(() => document.querySelector('[data-year-questions]')?.scrollIntoView({ block: 'start' })); await wait(300); await shot(`year-${name}`) }

  check('no page errors', !errors.filter((one) => !/ResizeObserver/.test(one)).length, errors.join(' | '))
} catch (error) {
  check('ran', false, error.stack)
} finally {
  await c.close()
}
done()
