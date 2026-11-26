// An everyday goal keeper opens Goals to see what needs them today. The goal whose day is nearest stands as a card
// over the list ("Needs you now"): its days left large with "days left" said, a bar of the time gone and how often
// it was logged, and one button, "Log progress". They press it: the goal opens beside the list with its log field
// taking the keys, they write a line and press Return, and the card says it was logged today. Under the cards the
// rest are rows in the app's one page column, their days left all ending on the column's word edge, the cards, the
// rows' lit fill and the drag line all ending on its box edge, and nothing heavy over the first row (the drag line is
// at the list's foot, said once).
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
    const days = rows.map((row) => row.querySelector('[data-goal-days] input')?.getBoundingClientRect().right ?? null)
    const right = (node) => node ? Math.round(node.getBoundingClientRect().right * 2) / 2 : null
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const first = rows[0]?.getBoundingClientRect().top ?? 0
    const hint = document.querySelector('[data-hint-line^="goals-drag"], [data-drag-hint]')?.getBoundingClientRect().top ?? null
    return {
      id: card?.getAttribute('data-need-card'),
      text: card?.textContent ?? '',
      bar: !!card?.querySelector('[role="progressbar"]'),
      listed: rows.map((row) => row.getAttribute('data-id')),
      days,
      // The column's own: Page's page-column, as Review and Writing have.
      column: !!document.querySelector('[data-goals-column]')?.closest('.page-column'),
      // Two cards stand side by side: the last one ends on the column's edge.
      boxes: [right([...document.querySelectorAll('[data-need-card]')].at(-1)), right(rows[0]), right(document.querySelector('[data-hint-line^="goals-drag"] [role="note"], [data-hint-line^="goals-drag"]'))],
      // Words on the ink edge: 0.5rem (list-ink less list-edge) in from the box edge.
      inset: right(rows[0]) - (days[0] ?? 0),
      want: 0.5 * rem,
      hintAbove: hint !== null && hint < first
    }
  })
  check('the nearest goal is a card over the list, its days left said in words', /\d+\s*days? left|Today/.test(seen.text), seen.text)
  check('the card draws the time gone and how often it was logged', seen.bar && /of the time gone/.test(seen.text) && /(logs? in|no logs yet)/.test(seen.text), seen.text)
  check('the card\'s goal is not drawn twice: it is not also a row', !seen.listed.includes(seen.id), seen.listed.join(','))
  check('every row\'s days left end on one edge', seen.days.length > 1 && seen.days.every((x) => x !== null && Math.abs(x - seen.days[0]) < 1), seen.days.join(','))
  check('Goals stands in the app\'s one page column', seen.column)
  check('the cards, the rows and the drag line end on one box edge', seen.boxes.every((x) => x !== null && Math.abs(x - seen.boxes[0]) <= 1), seen.boxes.join(','))
  check('the days left end on the word edge, inside the box edge', Math.abs(seen.inset - seen.want) <= 1.5, `${seen.inset} vs ${seen.want}`)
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
