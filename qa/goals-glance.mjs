// An everyday goal keeper opens Goals to see what needs them today. The goal whose day is nearest stands as a card
// over the list ("Needs you now"): its days left large with "days left" said, a bar of the time gone and how often
// it was logged, and one button, "Log progress". They press it: the goal opens beside the list with its log field
// taking the keys, they write a line and press Return, and the card says it was logged today. Under the cards the
// rest are rows in one column (never the panel's whole width), their days left all ending on one edge, and nothing
// heavy sits over the first row (the drag line is at the list's foot, said once).
//   qa/run-one.sh out-x goals-glance
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h, v, go, errors } = c
try {
  await v('settings:set', { sounds: false })
  await go('goals')
  const card = h.locator('[data-need-card]').first()
  await card.waitFor({ timeout: 10_000 })
  const seen = await h.evaluate(() => {
    const card = document.querySelector('[data-need-card]')
    const rows = [...document.querySelectorAll('[data-row][data-type="goal"]')]
    const days = rows.map((row) => row.querySelector('[data-goal-days]')?.getBoundingClientRect().right ?? null)
    const pane = document.querySelector('[data-goals-column]')?.closest('section')?.getBoundingClientRect().width ?? 0
    const first = rows[0]?.getBoundingClientRect().top ?? 0
    const hint = document.querySelector('[data-hint-line^="goals-drag"], [data-drag-hint]')?.getBoundingClientRect().top ?? null
    return {
      id: card?.getAttribute('data-need-card'),
      text: card?.textContent ?? '',
      bar: !!card?.querySelector('[role="progressbar"]'),
      listed: rows.map((row) => row.getAttribute('data-id')),
      days,
      width: rows[0]?.getBoundingClientRect().width ?? 0,
      pane,
      hintAbove: hint !== null && hint < first
    }
  })
  check('the nearest goal is a card over the list, its days left said in words', /\d+days left|Today/.test(seen.text.replace(/\s+/g, '')) && /days? left|Today/.test(seen.text), seen.text)
  check('the card draws the time gone and how often it was logged', seen.bar && /of the time gone/.test(seen.text) && /(logs? in|no logs yet)/.test(seen.text), seen.text)
  check('the card\'s goal is not drawn twice: it is not also a row', !seen.listed.includes(seen.id), seen.listed.join(','))
  check('every row\'s days left end on one edge', seen.days.length > 1 && seen.days.every((x) => x !== null && Math.abs(x - seen.days[0]) < 1), seen.days.join(','))
  check('the rows keep to one column, not the panel\'s whole width', seen.width > 0 && seen.width < 46 * 16 + 1 && seen.width < seen.pane - 40, `${seen.width} of ${seen.pane}`)
  check('nothing heavy over the first row: no drag line above the goals', !seen.hintAbove)

  // Log progress from the card: the goal opens with its log field taking the keys.
  await h.locator('[data-need-card] [data-need-log]').first().click()
  await h.waitForTimeout(1200)
  const focused = await h.evaluate(() => !!document.activeElement?.closest('[data-log-field], [data-log-box]'))
  check('“Log progress” opens the goal with its log field taking the keys', focused)
  await h.keyboard.type('Read forty pages on the train')
  await h.keyboard.press('Enter')
  await h.waitForTimeout(1200)
  const after = await h.locator(`[data-need-card="${seen.id}"]`).textContent().catch(() => '')
  check('the card now says it was logged today', /last log today/.test(after ?? ''), after)
  check('no errors on the page', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
