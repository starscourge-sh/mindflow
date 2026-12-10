// Stats is real from the first day: a person who keeps gems and cards but has written on few days sees their own
// numbers, never a "Your Stats start once..." goal with a faded sample of made-up ones beside them. A section with
// too little in it says so in its place, in one quiet line ("Writing: shows after a few days of writing").
// Run on a copy of the seeded sandbox; the probe takes the copy's writing days out itself before the app opens:
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [QA_SHOTS=dir] node qa/stats-from-day-one.mjs
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const db = process.env.QA_DATA && join(process.env.QA_DATA, 'sandbox', 'haligtree.db')
if (db && existsSync(db)) execFileSync('sqlite3', [db, 'delete from word_days'])
const c = await sandbox({ width: 1280, height: 900 })
const { h, v } = c
const shown = () => h.$$eval('section[data-group]', (all) => all.filter((one) => one.checkVisibility()).map((one) => one.dataset.group))
const big = (title) => h.evaluate((title) => document.querySelector(`section[data-group="${title}"] .mf-big-number`)?.textContent?.trim() ?? null, title)

try {
  await v('settings:set', { motion: false, sounds: false, readyShown: [] })
  const words = await v('words:stats')
  const stats = await v('stats')
  const studied = await v('study:stats')
  console.log(`(writing days ${words.daysWritten}; ${studied.cards} cards; ${stats.spans.week.captures} noted this week)`)
  await c.go('stats')
  await h.waitForTimeout(1500)
  const text = await h.evaluate(() => document.body.innerText)
  check('no goal and no sample of made-up numbers', !(await h.$('[data-goal-sample]')) && !/Your Stats start|What your Stats will look like|48,210|640 words/.test(text))
  check('Writing says in its place that it shows after a few days of writing', (await h.locator('[data-stats-later="Writing"]').textContent().catch(() => '')) === 'Writing: shows after a few days of writing')
  const glance = await shown()
  check('the real sections show: Remembering, This week, Days you opened it', ['Remembering', 'This week', 'Days you opened it'].every((one) => glance.includes(one)), glance.join(' | '))
  // The page leads "This week" with the first of these that is not zero: things noted down, tasks closed, cards reviewed.
  const lead = [stats.spans.week.captures, stats.spans.week.tasksDone, stats.spans.week.reviews].find((n) => n > 0) ?? 0
  check(`"This week" is the book's own number (${lead})`, (await big('This week')) === String(lead), await big('This week'))
  check(`"Days you opened it" is the book's own (${new Set(stats.days).size})`, (await big('Days you opened it')) === String(new Set(stats.days).size), await big('Days you opened it'))
  const kept = Math.round((studied.recalled / studied.checked) * 100)
  check(`"Remembering" is the book's own (${kept}%)`, (await big('Remembering')) === `${kept}%`, await big('Remembering'))
  check('no "Your Stats are ready" moment', !(await h.$('[data-ready-moment]')))
  if (process.env.QA_SHOTS) await c.both(join(process.env.QA_SHOTS, 'stats-day-one'))
  // Your month and Your year are real too.
  for (const name of ['Your month', 'Your year']) {
    await h.locator(`[data-chips="stats"] button[aria-label="${name}"]`).first().click()
    await h.waitForTimeout(900)
    check(`"${name}" shows its real sections`, (await shown()).length >= 3, (await shown()).join(' | '))
  }
  check('no page errors', !c.errors.length, c.errors.slice(0, 2).join(' | '))
} finally {
  await c.close()
}
done()
