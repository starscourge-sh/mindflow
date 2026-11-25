// An everyday user bins a task, looks away until its notice has gone, then presses ⌘Z: the task comes back.
// (The user, 25 Nov 2026: "why is there a time limit on undo?") ⌘Z holds a step after its notice goes, like any Mac app.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h } = c
const NAME = 'Read twenty pages before bed'
try {
  await h.locator('nav >> text=Tasks').first().click({ force: true })
  await h.waitForTimeout(1200)
  const row = () => h.locator(`text=${NAME}`).first()
  await row().click({ button: 'right', force: true })
  await h.waitForTimeout(400)
  await h.locator('[role="menuitem"]', { hasText: 'Move to the Bin' }).first().click({ force: true })
  await h.waitForTimeout(7000)
  check('the notice has gone after 7 s', !(await h.locator('[role="status"]', { hasText: 'Undo' }).first().isVisible().catch(() => false)))
  check('the task left the list', !(await row().isVisible().catch(() => false)))
  await h.keyboard.press('Meta+z')
  await h.waitForTimeout(1200)
  check('⌘Z after the notice went brings the task back', await row().isVisible().catch(() => false))
} finally {
  await c.close()
}
done()
