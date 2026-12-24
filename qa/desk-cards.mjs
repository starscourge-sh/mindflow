// An everyday person's tasks come due while they work. Fourteen at one time are one card in the corner, never fourteen:
// how many are left, each with its own circle in a list that scrolls to the last of them, and one “All later”. They tick
// one (it can be put back in place), put the rest off for an hour, take that back with Undo, then say no more reminders.
// One due alone says its time large; ticked, it is done, with Undo. Then a practice: 5 minutes of it to try, and on.
//   qa/run-one.sh out-gate desk-cards            (QA_SHOTS=<folder> keeps the pictures)
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ at: CALM_HOUR })
const { v, h, electron } = c
const wait = (ms) => h.waitForTimeout(ms)
const rows = (ids) => {
  const db = new DatabaseSync(join(process.env.QA_DATA, 'sandbox', 'haligtree.db'), { readOnly: true })
  try { return ids.map((id) => db.prepare('select status, alert_again_at as at from tasks where id = ?').get(id)) } finally { db.close() }
}
const due = async (titles) => {
  const at = new Date(c.now().getTime() - 60_000).toISOString()
  const ids = []
  for (const title of titles) {
    const made = await v('task:add', title)
    await v('task:save', made.id, { due: at, allDay: 0, notify: 'alerts', notifiedAt: null })
    ids.push(made.id)
  }
  await v('alerts:check')
  return ids
}
const corner = async () => {
  for (let i = 0; i < 50; i++) {
    const found = electron.windows().find((one) => one.url().includes('view=nudge') && !one.url().includes('at=pill'))
    if (found) return found
    await wait(200)
  }
  throw new Error('no card window')
}
const shot = async (w, name) => shots && w.screenshot({ path: join(shots, `${name}.png`), omitBackground: true })

try {
  const LONG = 'Reply to Dr Varga about the seminar on Vasari and the painters he never met, and ask whether the reading list can go out a week early'
  const names = ['Return the briefcase', 'Send the soup recipe to Mum', 'Book the train to Urbino', 'Water the fig tree', LONG, 'Pay the framer', 'Order more index cards', 'Take the library books back', 'Call the museum', 'Charge the recorder', 'Print the ticket', 'Plan the trip', 'Mend the lamp', 'Post the parcel']
  const ids = await due(names)
  const w = await corner()
  await w.waitForSelector('[data-nudge-tasks="14"]', { timeout: 8000 })
  await wait(700)
  await shot(w, 'many')
  const card = await w.evaluate(() => ({ cards: document.querySelectorAll('[data-nudge="task"]').length, says: document.querySelector('[data-nudge-words]').textContent, keys: document.querySelector('[data-desk-keys]').getBoundingClientRect().bottom, tall: innerHeight }))
  check('fourteen tasks due together are one card, its keys on screen', card.cards === 1 && /^tasks due at \d/.test(card.says) && card.keys < card.tall, JSON.stringify(card))
  const last = await w.evaluate(async (id) => {
    const list = document.querySelector('.desk-due')
    for (let n = 0; n < 40 && !document.querySelector(`[data-due="${id}"]`); n++) { list.scrollTop += 120; await new Promise((go) => setTimeout(go, 50)) }
    list.scrollTop = list.scrollHeight
    return !!document.querySelector(`[data-due="${id}"]`)
  }, ids.at(-1))
  check('every one of them can be reached in its list', last)

  const ring = w.locator(`[data-due="${ids.at(-1)}"] [data-nudge-done]`)
  await ring.click()
  await w.waitForSelector('[data-nudge-tasks="13"]')
  check('ticked, it is done and one fewer is left', rows([ids.at(-1)])[0].status === 'done')
  await ring.click()
  await w.waitForSelector('[data-nudge-tasks="14"]')
  check('pressed again, it is open as it was', rows([ids.at(-1)])[0].status === 'open')

  const before = rows(ids).map((one) => one.at)
  await w.click('[data-nudge-later]')
  await w.click('[data-later="1 hour"]')
  await w.waitForSelector('[data-nudge-said]')
  await wait(400)
  await shot(w, 'later')
  const away = rows(ids).map((one) => Math.round((Date.parse(one.at) - c.now().getTime()) / 60_000))
  check('“All later” puts every one off by the hour, and says so', away.every((one) => one >= 58 && one <= 60) && /about all 14 again/.test(await w.textContent('[data-nudge-said]')), away.join())
  await w.click('[data-nudge-undo]')
  await w.waitForSelector('[data-nudge-tasks="14"]')
  check('Undo asks again, each reminder as it was', JSON.stringify(rows(ids).map((one) => one.at)) === JSON.stringify(before))
  await w.click('[data-desk-close]')
  await w.waitForSelector('[data-nudge-said]')
  check('“No more reminders about these” ends them all', rows(ids).every((one) => one.at === null))

  // One more comes due while that answer is still said: a card of its own, and the fourteen stay answered.
  const [one] = await due(['Return the good umbrella'])
  await w.waitForSelector('[data-nudge-time]', { timeout: 8000 })
  check('one more due as the last are answered is alone on its card', await w.locator('[data-nudge-tasks]').count() === 0)
  await wait(500)
  await shot(w, 'one')
  await w.click('[data-nudge-done]')
  await w.locator('[data-nudge-said]', { hasText: 'good umbrella' }).waitFor()
  check('one alone, ticked, is done', rows([one])[0].status === 'done')
  await w.click('[data-nudge-undo]')
  await wait(500)
  check('and Undo opens it again', rows([one])[0].status === 'open')

  // A practice at its time, on a day it feels like too much: “Try 5 min”. At 5 the timer asks, never stops; kept going,
  // it is the same session, on toward its whole length.
  const { id: routine } = await v('task:add', 'Read twenty pages')
  await v('task:save', routine, { due: new Date(c.now().getTime() - 60_000).toISOString(), allDay: 0, recurrence: 'daily', notify: 'quiet' })
  await v('practices:set', routine, { on: true, targetMin: 30 })
  await h.evaluate(() => window.api.openInHome('view', 'home'))
  const offered = h.locator('[data-practice-now]')
  await v('practices:check')
  await offered.waitFor({ timeout: 8000 })
  const keys = await offered.locator('button').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') ?? one.textContent))
  check('a practice due offers to start, to try 5 minutes, to ask in 30, and not today', keys.join() === 'Start,Try 5 min,In 30 min,Not today', keys.join())
  await offered.locator('[data-practice-five-start]').click()
  const running = async () => v('focus:now')
  for (let i = 0; i < 40 && !(await running()); i++) await wait(100)
  const begun = await running()
  check('“Try 5 min” starts it with 5 minutes to count', begun?.plannedMs === 300_000 && begun.practiceTarget === 30, JSON.stringify(begun))
  // Five minutes later.
  const db = new DatabaseSync(join(process.env.QA_DATA, 'sandbox', 'haligtree.db'))
  db.prepare('update sessions set started_at = ? where id = ?').run(new Date(Date.parse(begun.startedAt) - 299_000).toISOString(), begun.id)
  db.close()
  await v('session:name', begun.id, 'Read twenty pages')
  const pill = electron.windows().find((one) => one.url().includes('view=focus'))
  await pill.waitForSelector('[data-practice-five]', { timeout: 8000 })
  await shot(pill, 'five')
  check('at 5 it says today counts, and asks', /5 minutes done, and today counts/.test(await pill.innerText('[data-practice-five]')))
  await pill.click('[data-practice-five-yes]')
  await wait(500)
  const on = await running()
  check('“Keep going” is the same session, on toward its whole length', on?.id === begun.id && on.plannedMs === null, JSON.stringify(on))
} catch (error) {
  check('the walk ran to its end', false, String(error?.message ?? error).slice(0, 300))
} finally {
  await c.close()
}
done()
