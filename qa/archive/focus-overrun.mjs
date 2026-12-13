// Time's up, and you kept working without seeing it (owner, 3 Dec). An everyday user starts a session on a task; it
// runs out; they keep "working" (made-up activity through main's QA hook, qa:over-active: never real input), and the
// pill counts the minutes past the end quietly beside Time's up. They press “Done”: the pill asks once, “You kept
// going 23 min past time. Count it?”. They press “Leave it out” by mistake, take it back with Undo, and close the
// question to decide later. The minutes wait as a dashed draft in Today by the hour on the Journal's page and in the
// task's Sessions; there they count it, and the task's time grows by those minutes, not by the idle ones.
//   QA_ARGS=--sandbox QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [QA_SHOTS=<dir>] node qa/focus-overrun.mjs
import { mkdirSync } from 'fs'
import { checks } from './harness.mjs'
import { sandbox, shiftClock, CALM_HOUR } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const SHOTS = process.env.QA_SHOTS ?? process.env.SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 900, at: CALM_HOUR })
const { electron, h, v, look, send, errors } = c
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const MIN = 60_000

// The clock moved on in main and every window, as task-in-session.mjs does: how a session runs out in a few seconds.
const base = c.now().getTime() - Date.now()
let ahead = 0
const forward = async (ms) => {
  ahead += ms
  await electron.evaluate((_, [code, by]) => new Function(`(${code})(${by})`)(), [shiftClock.toString(), base + ahead])
  await electron.context().addInitScript(`(${shiftClock.toString()})(${base + ahead})`)
  for (const page of electron.windows()) await page.evaluate(`(${shiftClock.toString()})(${base + ahead})`).catch(() => {})
}
const windowOf = async (part) => {
  for (let i = 0; i < 60; i++) {
    const found = electron.windows().find((one) => one.url().includes(part))
    if (found) return found
    await wait(200)
  }
  throw new Error(`no window ${part}`)
}
/** Until `test` holds, at most `tries` looks a quarter second apart. */
const until = async (test, tries = 40) => { for (let i = 0; i < tries; i++) { if (await test().catch(() => false)) return true; await wait(250) } return false }
/** A picture in the light and the dark look, of the pill window or a part of the main one. */
const both = async (name, take) => {
  if (!SHOTS) return
  for (const one of ['light', 'dark']) { await look(one); await wait(500); await take(`${SHOTS}/${name}-${one}.png`) }
  await look('light'); await wait(300)
}
const spentMs = async (id) => (await v('sessions:spent')).spent[id]?.[0] ?? 0

try {
  await v('settings:set', { sounds: false, hintRate: 0, countIn: false, focusShows: 'bubble', pillSits: 'free' })
  const task = (await v('task:add', 'Write up the bee survey', undefined, true)).id
  // A one-minute session, so its end comes at once.
  const id = await v('session:start', task, '', MIN)
  // The pill comes up as the app's own start brings it (tasks-view.tsx startOn).
  await h.evaluate(() => window.api.showFocus(true))
  const pill = await windowOf('view=focus')
  await wait(2500)
  // Time runs out, and the person works on for 23 minutes of the next 25 (two were away from the Mac).
  await forward(25 * MIN)
  await until(() => pill.evaluate(() => !!document.querySelector('[data-timeup]')))
  const counted = await v('qa:over-active', 23 * MIN)
  check('only the minutes the Mac was in use count past the end', Math.round(counted / MIN) === 23, `${counted / MIN} min`)
  const said = await until(() => pill.evaluate(() => /\+23 min over/.test(document.querySelector('[data-over-counting]')?.textContent ?? '')), 120)
  check('the pill says it quietly beside Time’s up: “+23 min over”', said, await pill.evaluate(() => document.querySelector('[data-over-counting]')?.textContent ?? 'none'))
  // In its own look: the small muted line under Time's up, never larger or in the accent.
  const ink = await pill.evaluate(() => { const one = document.querySelector('[data-over-counting]'); const s = getComputedStyle(one); return { size: s.fontSize, muted: !!one.closest('.text-muted-foreground') || one.classList.contains('text-muted-foreground') } })
  check('in the pill’s own small, muted words', ink.size === '12px' && ink.muted, JSON.stringify(ink))
  await both('1-pill-over', (path) => pill.screenshot({ path }))

  // Done, from the open pill.
  await pill.hover('[data-island]').catch(() => {})
  await wait(900)
  await pill.locator('[data-island-panel] button', { hasText: /^Done$/ }).first().click()
  const asked = await until(() => pill.evaluate(() => !!document.querySelector('[data-over-ask]')))
  check('closing it asks once, in the pill', asked && /You kept going 23 min past time/.test(await pill.locator('[data-over-ask]').innerText()), asked ? await pill.locator('[data-over-ask]').innerText() : 'no ask')
  // One filled button at a time (the owner, 13 Dec: "visual competition" between “Count” and Done).
  const waiting = await pill.evaluate(() => [...document.querySelectorAll('[data-end-screen] button')].filter((one) => getComputedStyle(one).backgroundColor !== 'rgba(0, 0, 0, 0)').map((one) => one.textContent.trim()))
  check('while it asks, “Count” is the one filled button; Done waits, quiet', waiting.length === 1 && /^Count/.test(waiting[0]), waiting.join(' | '))
  check('the session itself counts up to its end, the overrun not yet', Math.round((await spentMs(task)) / 1000) === 60, `${await spentMs(task)} ms`)
  await both('2-ask', (path) => pill.screenshot({ path }))

  // A first-timer presses the wrong one, and takes it back.
  await pill.click('[data-over-leave]')
  await until(() => pill.evaluate(() => document.querySelector('[data-over-ask]')?.getAttribute('data-over-ask') === 'left'))
  check('“Leave it out” leaves it out, and says so with Undo', (await v('session:over-of', id))?.state === 'left' && await pill.locator('[data-over-undo]').isVisible())
  await wait(400)
  const answered = await pill.evaluate(() => [...document.querySelectorAll('[data-end-screen] button')].filter((one) => getComputedStyle(one).backgroundColor !== 'rgba(0, 0, 0, 0)').map((one) => one.textContent.trim()))
  check('answered, Done fills in: the one filled button now', answered.length === 1 && answered[0] === 'Done', answered.join(' | '))
  await pill.click('[data-over-undo]')
  await until(() => pill.evaluate(() => !!document.querySelector('[data-over-count]')))
  check('Undo puts the question back, the minutes a draft again', (await v('session:over-of', id))?.state === 'draft' && await pill.locator('[data-over-count]').isVisible())
  // Not sure yet: closed to decide later.
  await pill.click('[data-over-later]')
  await wait(800)
  check('closed unanswered, it stays a draft', (await v('session:over-of', id))?.state === 'draft')

  // The Journal's page today: the dashed draft in Today by the hour, after the session's block.
  const today = await h.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  await send('day', today)
  const inDay = await until(() => h.evaluate((sid) => !!document.querySelector(`[data-day-timeline] [data-line-session="${sid}"] [data-over-draft]`), id))
  check('Today by the hour shows the draft under its session', inDay)
  const dashed = await h.evaluate(() => getComputedStyle(document.querySelector('[data-day-timeline] [data-over-draft]')).borderStyle)
  check('as a dashed bar', dashed === 'dashed', dashed)
  if (inDay) await both('3-draft-day', async (path) => { await h.locator('[data-day-timeline] [data-over-draft]').scrollIntoViewIfNeeded(); const b = await h.locator(`[data-line-session="${id}"]`).boundingBox(); await h.screenshot({ path, clip: { x: Math.max(0, b.x - 80), y: Math.max(0, b.y - 40), width: Math.min(900, b.width + 160), height: b.height + 80 } }) })

  // The task's Sessions: the same draft; a click offers the two answers, and they count it.
  await send('task', task)
  const inTask = await until(() => h.evaluate(() => !!document.querySelector('[data-task-sessions] [data-over-draft]')))
  check('the task’s Sessions shows the draft too', inTask)
  if (inTask) await both('4-draft-task', async (path) => { const one = h.locator('[data-task-sessions]'); await one.scrollIntoViewIfNeeded(); await one.screenshot({ path }) })
  await h.click('[data-task-sessions] [data-over-draft] button')
  await wait(400)
  check('a click offers “Count 23 min” and “Leave it out”', /Count 23 min/.test(await h.locator('[data-task-sessions] [data-over-draft]').innerText()) && await h.locator('[data-task-sessions] [data-over-leave]').isVisible())
  if (inTask) await both('5-draft-task-open', async (path) => h.locator('[data-task-sessions]').screenshot({ path }))
  await h.click('[data-task-sessions] [data-over-count]')
  const gone = await until(() => h.evaluate(() => !document.querySelector('[data-task-sessions] [data-over-draft]')))
  check('counted, the dashed bar goes', gone)
  check('and the task’s time grows by the 23 active minutes, not the 25 since', Math.round((await spentMs(task)) / MIN) === 24, `${(await spentMs(task)) / MIN} min`)
  const stats = await v('focus:task', task)
  check('the task’s focus numbers say the same', stats.minutes === 24, JSON.stringify(stats.minutes))
  check('no errors on the page', !errors.length, errors.join(' | '))
} finally {
  await c.close()
}
done()
