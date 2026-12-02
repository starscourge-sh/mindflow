// A learner meets a Review card in the Feed and explains it in their own words (item 149): “Explain it” opens a field
// under the question (gliding, the keys in it), ⌘↵ shows the answer, Hal AI's stand-in checks the words by meaning,
// the grade it suggests is lit and the line says so; grading keeps the words as a thought on the card. Then one who
// says "no idea": "Not the same in meaning", Again lit, and what was missed said under the grades.
// HALIGTREE_QA_CAPS=ai: the app's own stand-in for the Mac's model (understand.ts), no model and nothing sent.
process.env.HALIGTREE_QA_CAPS = 'ai'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
const { check, done } = checks()
const s = await sandbox({ width: 1400, height: 900 })
const { h, close } = s
try {
  await s.go('feed'); await h.waitForTimeout(2500)
  const quizzes = h.locator('[data-feed-post="quiz"]')
  if (!(await quizzes.count())) { check('a quiz card in the Feed', false); throw new Error('none') }
  const quiz = quizzes.first()
  await quiz.scrollIntoViewIfNeeded()
  const before = await quiz.evaluate((el) => el.getBoundingClientRect().height)
  await quiz.locator('[data-feed-quiz-typing]').click()
  const heights = []
  for (let n = 0; n < 6; n++) { heights.push(Math.round(await quiz.evaluate((el) => el.getBoundingClientRect().height))); await h.waitForTimeout(50) }
  const focused = await h.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  check('“Explain it” opens a field under the question, gliding open, the keys in it', heights[heights.length - 1] > before + 40 && heights.some((one) => one > before && one < heights[heights.length - 1]) && focused === 'Your answer', JSON.stringify({ before, heights, focused }))
  await h.keyboard.type('something roughly like it'); await h.screenshot({ path: `${process.env.QA_SHOTS}/quiz-typing.png` })
  await h.keyboard.press('Meta+Enter')
  await quiz.locator('[data-feed-meaning="close"]').waitFor({ timeout: 5000 }).catch(() => {})
  const said = await quiz.locator('[data-feed-quiz-said-typed]').textContent().catch(() => '')
  const lit = await quiz.locator('[data-feed-grade][data-suggested]').getAttribute('data-feed-grade').catch(() => null)
  await h.screenshot({ path: `${process.env.QA_SHOTS}/quiz-checked.png` })
  check('⌘↵ checks it by meaning: “Close enough: that suggests Good.”, Good lit', /Close enough: that suggests/.test(said ?? '') && lit === '3', JSON.stringify({ said, lit }))
  await quiz.locator('[data-feed-grade="3"]').click(); await h.waitForTimeout(600)
  const kept = await h.evaluate(async (id) => (await window.api.haligtree('glosses', id).catch(() => [])) ?? [], await quiz.getAttribute('data-feed-id'))
  check('grading keeps what you wrote as a thought on the card', JSON.stringify(kept).includes('something roughly like it'), JSON.stringify(kept).slice(0, 200))

  // The second card, if the day has one: an answer that is no answer.
  if ((await quizzes.count()) > 1) {
    const other = quizzes.nth(1)
    await other.scrollIntoViewIfNeeded()
    await other.locator('[data-feed-quiz-typing]').click()
    await h.keyboard.type('no idea')
    await h.keyboard.press('Meta+Enter')
    await other.locator('[data-feed-meaning="off"]').waitFor({ timeout: 5000 }).catch(() => {})
    const missed = await other.locator('[data-feed-quiz-missed]').textContent().catch(() => '')
    const again = await other.locator('[data-feed-grade][data-suggested]').getAttribute('data-feed-grade').catch(() => null)
    await h.screenshot({ path: `${process.env.QA_SHOTS}/quiz-missed.png` })
    check('"no idea": Again lit, and what was missed said under the grades, the grade still yours', again === '1' && /What you missed:.*The grade is yours/.test(missed ?? ''), JSON.stringify({ again, missed }))
  }
} catch (error) { check('ran', false, error.stack) } finally { await close() }
done()
