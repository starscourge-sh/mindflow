// An everyday user sets how long a task takes from its row, as easily as its date, and finds subtasks folded until they
// unfold them, kept that way after leaving the page.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const shots = process.env.QA_SHOTS
const c = await sandbox({ width: 1280, height: 860 })
const { h, v, go } = c
try {
  await v('settings:set', { sounds: false })
  await go('today'); await h.waitForTimeout(1500)
  // Folded unless turned by hand.
  check('subtasks start folded', (await h.locator('[data-fold-all]').getAttribute('data-fold-all')) === 'unfold')
  await h.locator('[data-fold-all]').click(); await h.waitForTimeout(800)
  await go('inbox'); await h.waitForTimeout(800); await go('today'); await h.waitForTimeout(1200)
  check('unfolded by hand, still unfolded after leaving', (await h.locator('[data-fold-all]').getAttribute('data-fold-all')) === 'fold')
  // A task with no length: "+ time" on pointing, then a length in one press.
  const tasks = await v('tasks')
  const plain = tasks.find((t) => t.status === 'open' && !t.estimate && !t.stepOf && /Voight/.test(t.title))
  const row = h.locator(`[data-task-row][data-id="${plain.id}"]`)
  const ghost = row.locator('[data-length-ghost]')
  const hidden = await ghost.evaluate((e) => getComputedStyle(e).opacity)
  await row.hover(); await h.waitForTimeout(300)
  const shown = await ghost.evaluate((e) => getComputedStyle(e).opacity)
  check('"+ time" only while pointed at', hidden === '0' && shown === '1', `${hidden} → ${shown}`)
  await ghost.click(); await h.waitForTimeout(500)
  if (shots) await h.screenshot({ path: `${shots}/length-open.png` })
  await h.locator('[data-length-tiles] button[aria-label="30 min"]').click(); await h.waitForTimeout(800)
  check('30 min in one press', (await v('tasks')).find((t) => t.id === plain.id).estimate === 30)
  await row.locator('[data-length-pick]').click(); await h.waitForTimeout(500)
  await h.getByLabel('Other length, in minutes').fill('50'); await h.keyboard.press('Enter'); await h.waitForTimeout(800)
  check('any other length, typed', (await v('tasks')).find((t) => t.id === plain.id).estimate === 50)
  if (shots) {
    await row.locator('[data-length-pick]').click(); await h.waitForTimeout(600)
    await h.locator('[data-length-tiles]').screenshot({ path: `${shots}/pick-own.png`, scale: 'device' })
    await h.locator('[data-length-tiles] button[aria-label="1 h"]').click(); await h.waitForTimeout(600)
    await row.locator('[data-length-pick]').click(); await h.waitForTimeout(600)
    await h.locator('[data-length-tiles]').screenshot({ path: `${shots}/pick-light.png`, scale: 'device' })
    await h.keyboard.press('Escape'); await c.theme('dark'); await h.waitForTimeout(800)
    await row.hover(); await row.locator('[data-length-pick]').click(); await h.waitForTimeout(600)
    await h.locator('[data-length-tiles]').screenshot({ path: `${shots}/pick-dark.png`, scale: 'device' })
  }
} catch (error) {
  check('ran to the end', false, String(error).slice(0, 400))
} finally { await c.close(); done() }
