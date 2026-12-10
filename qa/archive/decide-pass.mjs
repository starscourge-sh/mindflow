// An everyday person on deciding day: opens Decide from the Inbox toolbar's ⋯, under "Go through", keeps the first one as a
// gem with its key (P), archives the next (A), and walks on to the end. The bar sits clear of the traffic lights,
// the line saying what to do is whole, the item is a card with "1 of N", and each way shows its key.
//   qa/run-one.sh out-gate decide-pass [QA_SHOTS=dir]
import { mkdirSync } from 'node:fs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const { check, done } = checks()
// Thursday, the sandbox's deciding day.
const c = await sandbox({ width: 1440, height: 900, at: CALM_HOUR, weekday: 4 })
const { h } = c
const progress = () => h.evaluate(() => document.querySelector('[data-pass-progress]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null)

try {
  await c.go('inbox')
  await h.locator('header [data-list-more] [data-fit-more]:visible').first().click()
  await h.waitForTimeout(400)
  await h.getByRole('menuitem', { name: /^Go through/ }).first().click()
  await h.waitForTimeout(400)
  const way = h.getByRole('menuitem', { name: /Decide what to keep/ })
  check('the Inbox offers Decide', await way.count() > 0)
  await way.first().click()
  await h.waitForSelector('[data-pass-card]', { timeout: 8000 })
  // The lead types in: give it its second.
  await h.waitForTimeout(2200)
  const look = await h.evaluate(() => {
    const box = (q) => document.querySelector(q)?.getBoundingClientRect()
    const pill = box('[data-pass-bar] > span')
    const lead = document.querySelector('[data-pass-lead]')
    const ways = [...document.querySelectorAll('[data-pass-ways]')].map((one) => one.getAttribute('data-pass-ways'))
    const keys = document.querySelectorAll('[data-pass-actions] [data-ask-key]').length
    return { pill: pill && { left: pill.left, top: pill.top }, lead: lead?.textContent ?? '', leadCut: lead ? lead.scrollWidth > lead.clientWidth + 1 || lead.getBoundingClientRect().right > innerWidth : true, ways, keys }
  })
  // The lights end near x 72 in the main window (main/index.ts trafficLightPosition 20, 20).
  check('the Decide pill sits clear of the traffic lights', look.pill && look.pill.left >= 80, JSON.stringify(look.pill))
  check('the line saying what to do is whole', !look.leadCut && /Leaving it open is fine too\.$/.test(look.lead.trim()), look.lead)
  check('the ways are grouped: Keep, Let go, Later', look.ways.join() === 'Keep,Let go,Later', look.ways.join())
  check('every way shows its key', look.keys >= 11, String(look.keys))
  const first = await progress()
  const total = Number(first?.match(/of (\d+)/)?.[1] ?? 0)
  check('the card says where you are and what it counts, "1 of N to decide"', /^1 of \d+ to decide$/.test(first ?? ''), first)
  if (shots) await h.screenshot({ path: `${shots}/decide-card.png` })

  await h.keyboard.press('p')
  await h.waitForTimeout(1500)
  check('P keeps it as a gem and moves on', (await progress())?.startsWith('2 of'), await progress())
  if (total >= 2) {
    await h.keyboard.press('a')
    await h.waitForTimeout(1200)
    check('A archives it and moves on', total === 2 || (await progress())?.startsWith('3 of'), await progress())
  }
  // On to the end with Return, capped at what was there.
  for (let n = 0; n < total + 2 && !(await h.locator('[data-pass-summary]').count()); n++) {
    await h.keyboard.press('Enter')
    await h.waitForTimeout(350)
  }
  const summary = (await h.locator('[data-pass-summary]').textContent().catch(() => '')) ?? ''
  check('the end says what was done', /saved as a gem/.test(summary) && (total < 2 || /archived/.test(summary)), summary)
  if (shots) await h.screenshot({ path: `${shots}/decide-end.png` })
  await h.keyboard.press('Escape')
  await h.waitForTimeout(500)
  check('Esc leaves Decide', !(await h.locator('[data-pass]').count()))
  check('no errors on the page', !c.errors.length, c.errors.join(' | '))
} finally {
  await c.close()
}
done()
