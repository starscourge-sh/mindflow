// An everyday user whose Inbox has grown old: Settings' "Put away captures I haven't sorted after" says how many would
// move now, on its line for the choice made and over each other choice before it is picked; Home's Inbox line counts
// what came this week apart from the older ones ("12 new this week · 129 resting in Older captures"), never one
// "141 captures wait"; and its "Older captures" opens Archived, where they rest in that folder.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/older-captures.mjs
// The sandbox never puts captures away on its own (main/haligtree.ts putAwayOld); HALIGTREE_QA_PUTAWAY lets it here.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_PUTAWAY = '1'

const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 900 })
const { h, v, go, close } = s
const wait = (ms) => h.waitForTimeout(ms)
try {
  await v('settings:set', { sounds: false, hintRate: 0, autoArchive: 30 })
  // 1. Settings: the count before choosing.
  await go('settings'); await wait(800)
  await h.locator('[data-section="What comes back to you"]').first().click().catch(() => {})
  await wait(800)
  const line = h.locator('[data-put-away-preview]').first()
  await line.scrollIntoViewIfNeeded().catch(() => {})
  const said = (await line.innerText().catch(() => '')).trim()
  check('the setting says how many captures would move now', /\d[\d,]* captures? would move now|none would move now/.test(said), said)
  const chip = h.locator('button[aria-label="7 days"]').first()
  await chip.hover(); await wait(900)
  const tip = (await h.locator('[role="tooltip"]').allInnerTexts().catch(() => [])).join(' | ')
  check('pointing at "7 days" says how many that would move, before it is picked', /would move now/.test(tip), tip)
  check('pointing changed nothing', (await v('settings')).autoArchive === 30)

  // 2. The day's run, as Settings' choice starts it (the sandbox lets it run for this probe only): the old ones go to the folder.
  await v('putaway:now'); await wait(800)
  const resting = (await h.evaluate(() => window.api.captures.list())).filter((one) => one.archivedAt && one.folder === 'Older captures').length
  check('captures untouched for 30 days rest in "Older captures", in Archived', resting > 0, `${resting}`)
  await go('home'); await wait(1500)
  const home = (await h.locator('[data-home-inbox-line]').first().innerText().catch(() => '')).trim()
  check('Home never says one total that only grows', !/captures? wait to be sorted/.test(home), home)
  check('Home counts this week apart', /new this week|older captures? waits?|resting in Older captures/.test(home), home)
  if (/resting in Older captures/.test(home)) {
    await h.locator('[data-home-resting]').click(); await wait(1500)
    const heads = await h.evaluate(() => document.body.innerText.includes('Older captures'))
    check('"Older captures" opens Archived on that folder', heads)
  }
} finally {
  await close()
}
done()
