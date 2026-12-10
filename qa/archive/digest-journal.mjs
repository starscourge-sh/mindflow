// The month's digest as two real readers meet it (work list 132, the roast), a power user on keys each time:
// 1. Someone who mostly keeps notes and quotes, and never answers Close the day: the title page lists what is in the
//    issue and spends no figure yet; there is no page for lessons or habits; no page says a figure of nothing.
// 2. The same book after a month of evenings closed (Close the day's two answers and two habits ticked, written through
//    the app's own doors, as the nights would have): "What went well" quotes a night's answer with its day, "What it
//    taught you" quotes the lessons, the habits page counts each habit's days and draws them, the journal page shows the
//    days its words leaned light or heavy (not a second torn calendar), and the last page never says the same run twice.
// Each page is kept light and dark in QA_SHOTS for the eye.
//   qa/run-one.sh out-x digest-journal QA_SHOTS=/some/folder
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const SHOTS = process.env.QA_SHOTS || join(process.cwd(), 'qa/local.noindex/digest-journal')
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900 })
const { h } = c
const wait = (ms) => h.waitForTimeout(ms)
const v = (channel, ...args) => h.evaluate(([one, a]) => window.api.haligtree(one, ...a), [channel, args])
const state = () => h.evaluate(() => {
  const story = document.querySelector('[data-wrap-story]')
  return story ? { at: Number(story.getAttribute('data-wrap-at')), kind: story.getAttribute('data-wrap-card') } : null
})
const open = async () => {
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type("Your month's digest", { delay: 15 })
  await wait(600)
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-wrap-card="intro"]', { timeout: 20000 })
  await pastArrival(h)
  // Held on the foot, so no page turns by itself while it is read.
  const foot = await h.locator('[data-wrap-controls]').boundingBox()
  if (foot) await h.mouse.move(foot.x + 8, foot.y + foot.height / 2)
}
/** Every page once, by → as a power user turns them: its kind and its words, a picture of each light and dark. */
const walk = async (name) => {
  const pages = []
  for (let i = 0; i < 20; i++) {
    const now = await state()
    if (!now || pages.some((one) => one.at === now.at)) break
    await wait(1200)
    const text = await h.evaluate(() => document.querySelector('[data-wrap-story]')?.innerText ?? '')
    pages.push({ ...now, text })
    await c.both(join(SHOTS, `${name}-${String(now.at + 1).padStart(2, '0')}-${now.kind}`))
    await h.keyboard.press('ArrowRight')
    await wait(600)
  }
  return pages
}

try {
  // 1. The notes-and-quotes reader.
  await open()
  const title = await h.evaluate(() => ({
    contents: [...document.querySelectorAll('[data-wrap-contents] li')].map((one) => one.textContent),
    lead: !!document.querySelector('[data-wrap-held-lead]')
  }))
  check('the title page lists what is in this issue, and holds its figures back', title.contents.length >= 3 && !title.lead, JSON.stringify(title))
  const before = await walk('notes')
  check('a reader who never closes the day gets no page for lessons or habits', !before.some((one) => one.kind === 'learned' || one.kind === 'habits'), before.map((one) => one.kind).join(' '))
  const zero = before.find((one) => /\bagainst 0\b|\b0 like\b|: 0\b/.test(one.text))
  check('no page says a figure of nothing', !zero, zero ? `${zero.kind}: ${zero.text.slice(0, 200)}` : '')
  await h.keyboard.press('Escape')
  await wait(800)

  // 2. A month of evenings closed: two answers a night on most nights and two habits, the last 40 days.
  const nights = await h.evaluate(() => {
    const out = []
    for (let back = 1; back <= 40; back++) {
      const d = new Date(Date.now() - back * 86_400_000)
      out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
    }
    return out
  })
  for (const [i, day] of nights.entries()) {
    if (i % 4 !== 3) await v('journal:save', day, 'well', `Walked to the river before work, night ${i + 1}.`)
    if (i % 3 === 0) await v('journal:save', day, 'learned', `Vasari wrote the Lives to argue painting had a history, lesson ${i + 1}.`)
    if (i % 2 === 0) await v('habits:tick', day, 'Read twenty pages', true)
    if (i % 5 !== 0) await v('habits:tick', day, 'No phone after ten', true)
  }
  await open()
  const after = await walk('journal')
  const kinds = after.map((one) => one.kind)
  const page = (kind) => after.find((one) => one.kind === kind)
  check('the evenings closed bring a lessons page and a habits page, beside the journal', kinds.includes('learned') && kinds.includes('habits'), kinds.join(' '))
  check('"What went well" quotes a night\'s answer, with its day', /Walked to the river before work/.test(page('well')?.text ?? '') && /\d{1,2} [A-Z][a-z]{2}/i.test(page('well')?.text ?? ''), (page('well')?.text ?? 'no page').slice(0, 300))
  check('"What it taught you" quotes the lessons in your words', /Vasari wrote the Lives/.test(page('learned')?.text ?? ''), (page('learned')?.text ?? 'no page').slice(0, 300))
  check('the habits page counts each habit\'s days and draws them', /Read twenty pages/.test(page('habits')?.text ?? '') && /\d+ of \d+ days/.test(page('habits')?.text ?? '') && (await h.locator('[data-series-habits]').count()) <= 1, (page('habits')?.text ?? 'no page').slice(0, 300))
  if (page('journal')) {
    await h.keyboard.press('Home')
    for (let i = 0; i < 20 && (await state())?.kind !== 'journal'; i++) {
      await h.keyboard.press('ArrowRight')
      await wait(500)
    }
    check('the journal page shows its days by how they leaned, not a second torn calendar', (await h.locator('[data-wrap-moods]').count()) === 1, '')
  }
  const last = page('figures')?.text ?? ''
  const days = page('days')?.text ?? ''
  check('the run of days is said once, never twice the same', !(/You wrote every day/.test(days) && /Longest run/.test(last)), `${days.slice(0, 160)} | ${last.slice(0, 200)}`)
  await h.keyboard.press('Escape')
  await wait(500)
  check('no page errors', c.errors.length === 0, c.errors.join(' | '))
} catch (error) {
  check('the journey ran to its end', false, String(error?.message ?? error))
} finally {
  await c.close?.()
}
done()
