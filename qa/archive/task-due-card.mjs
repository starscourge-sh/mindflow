// An everyday person's task comes due while they work. Its card in the corner is the task's own row: its tick in the
// priority's ring, its name, its project small after it, "Due now · 12:00" under it, “Later” with its menu, the cross
// only on hover. They pick “Later” › “In 1 hour”: the card goes and the task is asked again an hour on. A second task
// comes due with the first's card still up: the two stack. They tick the second: done, with Undo, and Undo brings it back.
//
//   qa/run-one.sh out-gate task-due-card QA_SHOTS=/tmp/due
import { DatabaseSync } from 'node:sqlite'
import { join } from 'path'
import { mkdirSync } from 'fs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => new Promise((go) => setTimeout(go, ms))
const c = await sandbox({ at: CALM_HOUR })
const { v, electron } = c
const againAt = (id) => {
  const db = new DatabaseSync(join(process.env.QA_DATA, 'sandbox', 'haligtree.db'), { readOnly: true })
  try { return db.prepare('select alert_again_at as at, status from tasks where id = ?').get(id) } finally { db.close() }
}
const cardWindow = async () => {
  for (let i = 0; i < 50; i++) {
    const found = electron.windows().find((one) => one.url().includes('view=nudge') && !one.url().includes('at=pill'))
    if (found) return found
    await wait(200)
  }
  throw new Error('no card window')
}
const due = async (title, priority, project) => {
  const made = await v('task:add', title)
  await v('task:save', made.id, { due: new Date(c.now().getTime() - 60_000).toISOString(), allDay: 0, notify: 'alerts', notifiedAt: null, priority })
  if (project) await v('projects:file', [made.id], project)
  await v('alerts:check')
  return made.id
}
const look = async (card, name) => {
  if (!shots) return
  await c.look(name)
  await wait(350)
  await card.screenshot({ path: join(shots, `due-${name}.png`) })
}

try {
  const studio = await v('projects:make', 'Studio')
  const first = await due('Send Shaun the loom on the jackhammer test', 2, studio)
  const w = await cardWindow()
  const card = w.locator('[data-nudge-task]').first()
  await card.waitFor({ timeout: 8000 })
  check('the card names the task', (await card.locator('[data-nudge-words]').innerText()).includes('Send Shaun the loom'))
  check('its project is said after it', (await card.locator('[data-nudge-project]').innerText()).includes('Studio'))
  check('the tick wears High\'s ring', (await card.locator('[data-task-tick]').getAttribute('data-priority')) === '2')
  check('it says when it was due', /Due now · \d/.test(await card.locator('[data-nudge-lead]').innerText()))
  const cross = card.getByRole('button', { name: 'Got it' })
  await w.mouse.move(1, 1)
  await wait(300)
  check('the cross is hidden at rest', Number(await cross.evaluate((one) => getComputedStyle(one).opacity)) < 0.1)
  await look(card, 'light')
  await look(card, 'dark')
  await card.hover()
  await wait(300)
  check('the cross shows on hover', Number(await cross.evaluate((one) => getComputedStyle(one).opacity)) > 0.9)
  if (shots) await card.screenshot({ path: join(shots, 'due-hover.png') })

  // A second one comes due: the two stack, the newest on top.
  const second = await due('Book the dentist', 1, null)
  await w.locator('[data-nudge-task]').nth(1).waitFor({ timeout: 8000 })
  check('two due tasks stack', (await w.locator('[data-nudge-task]').count()) === 2)
  if (shots) await w.screenshot({ path: join(shots, 'due-stacked.png') })

  // Later › In 1 hour on the first.
  const firstCard = w.locator('[data-nudge-task]', { hasText: 'Send Shaun' })
  await firstCard.locator('[data-nudge-later]').click()
  const menu = firstCard.locator('[data-nudge-later-menu]')
  await menu.waitFor({ timeout: 3000 })
  if (shots) { await wait(400); await w.screenshot({ path: join(shots, 'due-later-menu.png') }) }
  const before = Date.now()
  await menu.locator('[data-later="In 1 hour"]').click()
  await firstCard.waitFor({ state: 'detached', timeout: 4000 })
  const asked = againAt(first)
  const inMs = asked?.at ? new Date(asked.at).getTime() - (c.now().getTime() + (Date.now() - before)) : NaN
  check('Later › In 1 hour asks again in an hour', Math.abs(inMs - 3600_000) < 120_000, `${asked?.at}`)

  // Ticking the second: done, said with Undo; Undo brings it back.
  await w.locator('[data-nudge-task]', { hasText: 'Book the dentist' }).locator('[data-task-tick]').click()
  const said = w.locator('[data-nudge-said]')
  await said.waitFor({ timeout: 4000 })
  check('ticked, the task is done', againAt(second)?.status === 'done')
  check('the card says it, with Undo', (await said.innerText()).includes('Done: Book the dentist'))
  await said.locator('[data-nudge-undo]').click()
  await wait(800)
  check('Undo brings it back', againAt(second)?.status === 'open')
} catch (error) {
  check('the journey ran', false, String(error?.stack ?? error))
} finally {
  await c.close()
}
done()
