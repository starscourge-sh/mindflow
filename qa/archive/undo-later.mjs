// An everyday user bins a task, looks away until its notice has gone, then presses ⌘Z: the task comes back.
// (The user, 25 Nov 2026: "why is there a time limit on undo?") ⌘Z holds a step after its notice goes, like any Mac app.
// Then a step that would put back an old copy: they move a task to next week, the notice goes, the task is renamed
// (as from another window), and ⌘Z later says "Changed since; nothing undone" rather than writing the old task over
// the new name: the task keeps its new name and its new week.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v } = c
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

  // A step that would put back an old copy, after the thing changed: dropped, and said.
  await row().click({ button: 'right', force: true })
  await h.waitForTimeout(400)
  await h.locator('[role="menuitem"]', { hasText: 'Do it next week' }).first().click({ force: true })
  await h.waitForTimeout(7000)
  const task = (await v('tasks')).find((one) => one.title === NAME)
  const moved = task?.dueAt
  check('moved to next week', !!task && !!moved, JSON.stringify(task?.dueAt))
  await v('task:save', task.id, { title: `${NAME}, slowly` })
  await h.waitForTimeout(800)
  await h.locator('body').click({ position: { x: 5, y: 400 }, force: true })
  await h.keyboard.press('Meta+z')
  const said = h.locator('[role="status"]', { hasText: 'Changed since; nothing undone' }).first()
  check('⌘Z says the task changed since, and undoes nothing', await said.waitFor({ timeout: 3000 }).then(() => true, () => false))
  const after = (await v('tasks')).find((one) => one.id === task.id)
  check('the task keeps its new name and its new week', after?.title === `${NAME}, slowly` && after?.dueAt === moved, JSON.stringify({ title: after?.title, due: after?.dueAt }))
} finally {
  await c.close()
}
done()
