// A first-timer on About you (item 154): one question to a page, set as Name it is. They type a thought and press
// Return (it is kept in the Inbox and the next question comes), pick what Haligtree is for and see what it does for
// them beside it, go back a question with ← and find their thought still there, skip a question with Continue, then
// write a goal and press Return: the summary says what was done. Pictures of each question with QA_SHOTS=<folder>.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/welcome-about-you.mjs
import { mkdirSync } from 'fs'
import { join } from 'path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

delete process.env.QA_ARGS
const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800, seeded: false })
const { h, errors, close } = c
const chapter = () => h.evaluate(() => (document.querySelector('.mf-welcome footer .sr-only')?.textContent ?? '').replace(/^Chapter \d+ of \d+: /, ''))
const tag = () => h.evaluate(() => document.querySelector('.mf-welcome [data-step-tag]')?.textContent ?? '')
const title = () => h.evaluate(() => document.querySelector('.mf-welcome h1')?.textContent ?? '')
const shot = (name) => SHOTS && h.screenshot({ type: 'png', scale: 'css', path: join(SHOTS, `about-you-${name}.png`) })
const settle = () => h.waitForTimeout(1600)
try {
  await h.waitForSelector('[data-intro]', { timeout: 10000 })
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-thesis="line"]', { timeout: 8000 })
  await h.keyboard.press('x')
  await h.waitForSelector('[data-thesis="gap-2"]', { timeout: 8000 })
  await h.waitForTimeout(400)
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-you-answer="mind"]', { timeout: 8000 })
  await settle()
  check('About you opens on its first question alone, said as the title', (await chapter()) === 'You' && /1 of 5/.test(await tag()) && /on your mind/i.test(await title()), `${await tag()} | ${await title()}`)
  check('one question on the page: no other question is drawn', (await h.locator('[data-you-answer]').count()) === 1)
  check('its field has the focus, so typing starts at once', await h.evaluate(() => document.activeElement?.hasAttribute('data-welcome-first')))
  await shot('1-mind')
  await h.keyboard.type('Buy flour for the bread')
  await h.waitForTimeout(300)
  check('the note beside it shows the words as they are typed', /Buy flour/.test(await h.locator('[data-you-side]').innerText()))
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-you-answer="use"]', { timeout: 4000 }).catch(() => null)
  await settle()
  check('Return keeps the thought and turns to question 2', /2 of 5/.test(await tag()), await tag())
  const inbox = await h.evaluate(async () => (await window.api.captures.list()).filter((one) => one.label.startsWith('Buy flour')).length)
  check('the thought is in the Inbox once, not twice', inbox === 1, String(inbox))
  check('before a pick the side is an example, said to be one', (await h.locator('[data-you-side][data-you-example]').count()) === 1)
  await h.click('[data-you-answer="use"] button:has-text("Study")')
  await h.waitForTimeout(500)
  check('picking Study shows what Haligtree will do for studying beside it', /For studying/.test(await h.locator('[data-you-side]').innerText()) && !(await h.locator('[data-you-side][data-you-example]').count()))
  await shot('2-use')
  // A wrong turn: back a question.
  await h.locator('body').click({ position: { x: 5, y: 400 } })
  await h.keyboard.press('ArrowLeft')
  await h.waitForSelector('[data-you-answer="mind"]', { timeout: 4000 }).catch(() => null)
  check('← comes back to question 1, the thought still in its field', /1 of 5/.test(await tag()) && (await h.inputValue('[data-welcome-first]').catch(() => '')) === 'Buy flour for the bread', await tag())
  // On again with the button, then Continue past "What did you use before?" without an answer.
  for (const want of ['2 of 5', '3 of 5', '4 of 5', '5 of 5']) {
    await h.click('.mf-welcome footer button:has-text("Continue")')
    await settle()
    check(`Continue turns to question ${want}`, (await tag()).includes(want), await tag())
    // The foot's mark for About you fills a fifth a question, agreeing with the tag.
    const filled = await h.evaluate(() => {
      const mark = document.querySelector('[data-mark-to][aria-current="step"] > span')
      const fill = mark?.querySelector('span')
      return mark && fill ? fill.getBoundingClientRect().width / mark.getBoundingClientRect().width : -1
    })
    const should = Number(want[0]) / 5
    check(`the foot's mark is ${Math.round(should * 100)}% filled on question ${want}`, Math.abs(filled - should) < 0.08, filled.toFixed(2))
    if (want === '3 of 5') await shot('3-from')
    if (want === '4 of 5') await shot('4-tag')
  }
  check('the goal field has the focus', await h.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'A goal'))
  await h.keyboard.type('Read the whole Dune saga')
  await h.waitForTimeout(700)
  await shot('5-goal')
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-payoff]', { timeout: 6000 }).catch(() => null)
  check('Return on the last question shows what was done with the answers', (await h.locator('[data-payoff]').count()) === 1 && /shaped for you/.test(await title()), await title())
  check('the goal was made once', (await h.evaluate(async () => (await window.api.haligtree('items', 'goal')).filter((one) => one.title === 'Read the whole Dune saga').length)) === 1)
  await shot('6-payoff')
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the walk finished', false, String(error).slice(0, 300))
} finally {
  await close()
  done()
}
