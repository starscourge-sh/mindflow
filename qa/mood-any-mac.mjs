// The Journal's day moods on a Mac with no Apple Intelligence (work list item 67), as an everyday user on such a Mac sees
// them: HALIGTREE_QA_CAPS=every stands that Mac in, and the example days are then read by the Mac's own Natural Language
// tools (offline, no word for the feeling), never by a model that is not there.
//   1. The month's example days each get a mood, marked as the Mac's own read (not Hal AI's), and with no word.
//   2. The read is gentle: not every day is low or bright; most land in the middle, as a plain day should.
//   3. A past day's page says "Your Mac's read" (never "Hal AI's read"); a click on a dot sets your own, which wins, and
//      "Use your Mac's read" gives it back.
//   qa/run-one.sh out-x mood-any-mac HALIGTREE_QA_CAPS=every QA_SHOTS=/some/folder
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_CAPS = 'every'
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const { check, done } = checks()
let c
try {
  c = await sandbox({ width: 1440, height: 900 })
  const { h, send } = c
  const wait = (ms) => h.waitForTimeout(ms)
  const v = (channel, ...args) => h.evaluate(([one, a]) => window.api.haligtree(one, ...a), [channel, args])
  const pad = (n) => String(n).padStart(2, '0')
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }

  // 1. Every example day is read, a few at a time: wait for them, at most two minutes.
  let moods = []
  for (let i = 0; i < 120 && moods.length < 25; i++) {
    moods = await v('mood:span', day(70), day(0))
    if (moods.length < 25) await wait(1000)
  }
  const spread = [1, 2, 3, 4, 5].map((step) => moods.filter((one) => one.mood === step).length)
  console.log(`moods read: ${moods.length}; by step 1 to 5: ${spread.join(', ')}`)
  check('the example days have moods on a Mac with no model', moods.length >= 20, `${moods.length}`)
  check('each is marked as the Mac\'s own read, with no word for the feeling', moods.every((one) => one.by === 'words' && !one.word), JSON.stringify(moods.slice(0, 2)))
  // 2. Gentle: the middle step is the widest, and a clear lean is the exception.
  check('the read is gentle: the middle step is the most common, and no more than a fifth of the days are low or a bit down', spread[2] >= Math.max(...spread) && spread[0] + spread[1] <= moods.length * 0.2, spread.join(','))

  // 3. A day's page.
  const target = moods[Math.floor(moods.length / 2)].day
  await send('day', target)
  await h.waitForSelector('[data-day-mood]', { timeout: 15000 })
  await wait(800)
  const heading = await h.evaluate(() => document.querySelector('[data-day-mood] p')?.textContent ?? '')
  check('the day says "Your Mac\'s read", never Hal AI\'s', heading === 'Your Mac’s read' && !/Hal AI/.test(await h.evaluate(() => document.querySelector('[data-day-mood]')?.textContent ?? '')), heading)
  if (shots) for (const name of ['light', 'dark']) { await c.look(name); await h.screenshot({ path: join(shots, `mood-read-${name}.png`) }) }
  await c.look('light')
  const read = moods.find((one) => one.day === target).mood
  const other = read === 5 ? 4 : read + 1
  await h.click(`[data-day-mood] [data-mood-step="${other}"]`); await wait(600)
  check('a click on a dot sets your own, and it wins', (await v('mood:span', target, target))[0]?.own === true && (await v('mood:span', target, target))[0]?.mood === other)
  check('the page then says "Your mood" and offers "Use your Mac\'s read"', (await h.evaluate(() => document.querySelector('[data-day-mood] p')?.textContent)) === 'Your mood' && /Use your Mac’s read/.test(await h.locator('[data-mood-back]').textContent()))
  if (shots) await h.screenshot({ path: join(shots, 'mood-own-light.png') })
  await h.click('[data-mood-back]'); await wait(600)
  check('"Use your Mac\'s read" gives the Mac\'s read back', (await v('mood:span', target, target))[0]?.mood === read)
} catch (error) {
  check('the walk ran to its end', false, String(error?.stack ?? error).slice(0, 400))
} finally {
  await c?.close().catch(() => {})
}
done()
