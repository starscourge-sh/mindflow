// The Feed, as an everyday person scrolls it (22 Nov and 29 Oct asks): a review card is unmistakable, never read as a
// post of their own words: "Review" over it, a card's mark in the avatar's place, its question on a card's face that
// turns over to its answer on "Show answer", graded as Review would. A grade never lands by accident (5 Dec, the owner's
// "Nebulous"): after a click on the card to read it, Space and a number do nothing to it; a grade says so in the one
// notice, whose Undo opens the grades again. Then, on a post of their own, "Save as image…"
// first shows the picture it will save: Escape leaves nothing saved and no save box opened; "Save…" opens the box
// (stubbed in main, so nothing is written).
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/feed-review-save.mjs
// QA_SHOTS=dir keeps the card's two sides and the preview.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const s = await sandbox({ width: 1400, height: 900 })
const { h, v, go, electron, close } = s
const shots = process.env.QA_SHOTS
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // The save box counted, never shown: Cancel is its answer.
  await electron.evaluate(({ dialog }) => {
    globalThis.__saveAsked = 0
    dialog.showSaveDialog = async () => (globalThis.__saveAsked++, { canceled: true, filePath: undefined })
  })
  await go('feed')
  await h.waitForTimeout(2000)

  const quiz = h.locator('[data-feed-post="quiz"]').first()
  if (await quiz.count()) {
    await quiz.scrollIntoViewIfNeeded()
    check('a review card says "Review" over it', /^Review/.test(await quiz.locator('[data-feed-review-label]').innerText().catch(() => '')))
    check('its question sits on a card face, never as a post with your name', await quiz.locator('[data-feed-quiz-side="question"] [data-feed-quiz-prompt]').count() === 1 && await quiz.locator('[data-feed-account]').count() === 0)
    if (shots) await quiz.screenshot({ path: `${shots}/feed-review-question.png` })
    // A click on the card's words to read it, then Space (to scroll on) and a stray number: no answer, no grade.
    await quiz.locator('[data-feed-quiz-prompt]').click()
    await h.keyboard.press('Space')
    await h.keyboard.press('1')
    await h.waitForTimeout(500)
    check('after a click on it, Space and "1" neither turn it over nor grade it', await quiz.locator('[data-feed-quiz-side="question"]').count() === 1 && await quiz.getAttribute('data-feed-graded') === null)
    await quiz.locator('[data-feed-quiz-show]').click()
    await h.waitForTimeout(500)
    check('"Show answer" turns it over to the answer, the question still above it', await quiz.locator('[data-feed-quiz-side="answer"] [data-feed-quiz-answer]').count() === 1 && await quiz.locator('[data-feed-quiz-side="answer"] [data-feed-quiz-prompt]').count() === 1)
    if (shots) await quiz.screenshot({ path: `${shots}/feed-review-answer.png` })
    await quiz.locator('[data-feed-grade="3"]').click()
    await h.waitForTimeout(600)
    check('graded as Review would, and the label says so', /graded here/.test(await quiz.locator('[data-feed-review-label]').innerText().catch(() => '')) && /Graded/.test(await quiz.locator('[data-feed-quiz-said]').innerText().catch(() => '')))
    // The day “Good” promised is the day the grade set (it once said "in 4 days" and set 6).
    const promised = (await quiz.locator('[data-feed-grade="3"] span').last().innerText().catch(() => '')).trim()
    const set = /back (.+?)\./.exec(await quiz.locator('[data-feed-quiz-said]').innerText().catch(() => ''))?.[1]
    check('the grade sets the day its button promised', !!promised && promised === set, `button "${promised}", graded "${set}"`)
    const notice = h.locator('[data-toast]', { hasText: 'Review card graded' }).last()
    check('the grade is said in the notice, with Undo', await notice.count() === 1 && await notice.locator('button', { hasText: 'Undo' }).count() === 1)
    await notice.locator('button', { hasText: 'Undo' }).click().catch(() => {})
    await h.waitForTimeout(800)
    check('Undo on the notice takes the grade back: the grades are open again', await quiz.getAttribute('data-feed-graded') === null && await quiz.locator('[data-feed-grade="3"]:not([disabled])').count() === 1)
  } else check('the sandbox Feed has a review card due today', false, 'none shown')

  // "Save as image…" on a post: the picture first.
  const post = h.locator('[data-feed-post="nugget"]:not([data-private])').first()
  await post.locator('[data-feed-words], [data-feed-quote], [data-feed-title]').first().click({ button: 'right' })
  await h.waitForTimeout(400)
  await h.locator('[role="menu"]').last().getByText('Save as image…').click()
  await h.waitForTimeout(1200)
  const preview = h.locator('[data-feed-save-preview] img')
  check('the picture shows before anything is saved', await preview.evaluate((img) => img.complete && img.naturalWidth > 200).catch(() => false))
  if (shots) await h.screenshot({ path: `${shots}/feed-save-preview.png` })
  await h.keyboard.press('Escape')
  await h.waitForTimeout(500)
  check('Escape: nothing saved, no save box', await h.locator('[data-feed-save-preview]').count() === 0 && await electron.evaluate(() => globalThis.__saveAsked) === 0)
  await post.locator('[data-feed-words], [data-feed-quote], [data-feed-title]').first().click({ button: 'right' })
  await h.waitForTimeout(400)
  await h.locator('[role="menu"]').last().getByText('Save as image…').click()
  await h.waitForTimeout(1200)
  await h.locator('[data-sure-yes]').click()
  await h.waitForTimeout(600)
  check('"Save…" then asks where, once', await electron.evaluate(() => globalThis.__saveAsked) === 1)
} catch (error) {
  check('the journey ran to the end', false, String(error))
} finally {
  await close()
}
done()
