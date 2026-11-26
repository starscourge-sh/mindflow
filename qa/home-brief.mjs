// An everyday person opening Haligtree in the morning: Home leads with the Brief (today's painting, the date up the
// left margin and the time down the right, an italic line on what the day holds, one sticker), the sticker takes
// them to the one thing to do (Review, with cards due), and Home ends with what it was made from. Then the What's
// new page reads as a changelog: every release on one page, the month index beside it with the month in view marked,
// and a click on a month glides to its release. Frames light and dark go to QA_SHOTS.
//
//   qa/run-one.sh out-x home-brief QA_SHOTS=/tmp/brief
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1280, height: 860, at: '08:40' })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && c.both(`${shots}/${name}`)
try {
  await c.go('home')
  await wait(1500)
  const brief = h.locator('[data-home-brief]')
  check('Home leads with the Brief', await brief.isVisible())
  const sides = await h.evaluate(() => ['[data-brief-date]', '[data-brief-time]'].map((one) => { const el = document.querySelector(one); return el ? { mode: getComputedStyle(el).writingMode, shown: el.checkVisibility() } : null }))
  check('the date and the time stand in the margins, set upright', sides.every((one) => one?.shown && one.mode === 'vertical-rl'), JSON.stringify(sides))
  const caption = (await h.locator('[data-brief-caption]').textContent()) ?? ''
  check('the caption says what the day holds', /card|task|Inbox|Nothing is due/.test(caption), caption)
  await shot('brief')
  // One sticker, the day's one thing: the sandbox has cards due, so it is the review.
  check('one sticker on the page', (await h.locator('[data-brief-go]').count()) === 1)
  await h.locator('[data-brief-go]').click()
  await wait(1200)
  check('the sticker opens Review', await h.evaluate(() => !!document.querySelector('[data-page="review"]')))
  await c.go('home')
  await wait(1200)
  await h.evaluate(() => { const el = document.querySelector('[data-page="home"] .mf-more'); if (el) el.scrollTop = el.scrollHeight })
  await wait(600)
  const made = (await h.locator('[data-home-made]').textContent().catch(() => '')) ?? ''
  check('Home ends with what it was made from', /^Made for you from .*\d.* things in your/.test(made), made)
  await shot('made-from')

  // A power user reading the changelog: every release on one page, the month index beside it.
  await c.go('whatsnew')
  await wait(1200)
  const releases = await h.locator('[data-release-page]').count()
  check('every release is on the one page', releases >= 3, `${releases}`)
  const marked = await h.locator('[data-month][aria-current="true"]').count()
  check('one month is marked as in view', marked === 1, `${marked}`)
  // Read down to the oldest, then back with the index: the month's first release comes to the top.
  await h.locator('[data-release-page]').last().scrollIntoViewIfNeeded()
  await wait(500)
  const first = h.locator('[data-release-page]').first()
  const month = await first.getAttribute('data-day')
  await h.locator(`[data-month="${month.slice(0, 7)}"]`).click()
  await wait(900)
  const top = await first.evaluate((el) => el.getBoundingClientRect().top)
  check('a month click brings its first release to the top', top >= 0 && top < 260, `${Math.round(top)}`)
  await shot('whats-new')
  check('no errors', !c.errors.length, c.errors.join(' | '))
} finally {
  await c.close()
  done()
}
