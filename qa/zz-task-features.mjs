// Lead's look (not a probe): work list items 276, 280, 282, 268 and 285 in Tasks, each screenshotted to QA_SHOTS.
// Run: qa/run-one.sh out-gate zz-task-features QA_SHOTS=/tmp/shots
// 276 tick-off: frames every 50 ms through one tick (fills, holds, fades and closes up, never unticked first).
// 280 out of a project: the picker's "No project" row, the × on the task page, a drop onto Tasks in the sidebar.
// 282 Maybe: two held tasks picked, "Bring back 2" on the bar; the Maybe heading's own menu.
// 268 Done: grouped by This week, Last week, months; "Earlier · N".
// 285 the task menu in islands (When, Priority, Do, Open, Move, Share, Bin).
import { sandbox } from './sandbox-lib.mjs'
const shots = process.env.QA_SHOTS ?? '/tmp'
const c = await sandbox({ width: 1440, height: 900 })
const { h, v } = c
const shot = (name) => h.screenshot({ path: `${shots}/${name}.png` })
const say = (...a) => console.log(...a)
try {
  let tasks = (await v('tasks')).filter((one) => one.status === 'open' && !one.recurrence)
  say('open tasks', tasks.length)

  // 285: the menu, right-clicked on a row of All.
  await c.go('alltasks'); await h.waitForTimeout(1200)
  const firstRow = h.locator('[data-task-row] [data-row]').first()
  await firstRow.click({ button: 'right' }); await h.waitForTimeout(400)
  say('285 islands', await h.evaluate(() => [...document.querySelectorAll('[role="menu"] [data-menu-group]')].map((one) => one.getAttribute('data-menu-group'))))
  await shot('285-task-menu')
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)

  // 280: a task in a project, out through the picker, then the ×, then a drop onto Tasks.
  const projects = await v('projects')
  const project = projects.find((one) => !one.archived)
  if (!project) say('280 SKIP: no project in the sandbox')
  else {
    const [a, b, d] = tasks.slice(0, 3)
    await v('projects:file', [a.id, b.id, d.id], project.id); await h.waitForTimeout(600)
    await c.go('alltasks'); await h.waitForTimeout(900)
    await h.locator(`[data-task-row][data-id="${a.id}"] [data-row]`).click(); await h.waitForTimeout(600)
    await h.keyboard.press('Shift+Meta+KeyM'); await h.waitForTimeout(700)
    say('280 picker first row', await h.evaluate(() => document.querySelector('[data-folder-pick-list] [data-folder-pick]')?.textContent))
    await shot('280-picker-no-project')
    await h.locator('[data-folder-pick="none"]').click(); await h.waitForTimeout(600)
    say('280 notice', await h.evaluate(() => document.querySelector('[data-sonner-toast]')?.textContent))
    await shot('280-picker-notice')
    // The × on the task page's Project field.
    await h.locator(`[data-task-row][data-id="${b.id}"] [data-row]`).click(); await h.waitForTimeout(700)
    await shot('280-project-field')
    await h.locator('[data-task-project-out]').click(); await h.waitForTimeout(600)
    say('280 × notice', await h.evaluate(() => document.querySelector('[data-sonner-toast]')?.textContent))
    await shot('280-project-x')
    // Carried onto Tasks in the sidebar.
    const row = await h.locator(`[data-task-row][data-id="${d.id}"]`).boundingBox()
    const side = await h.locator('[data-project-drop="none"]').first().boundingBox()
    if (row && side) {
      await h.mouse.move(row.x + 60, row.y + row.height / 2); await h.mouse.down()
      for (let i = 1; i <= 20; i++) { await h.mouse.move(row.x + 60 + ((side.x + 30 - row.x - 60) * i) / 20, row.y + row.height / 2 + ((side.y + side.height / 2 - row.y - row.height / 2) * i) / 20); await h.waitForTimeout(30) }
      await h.waitForTimeout(300); await shot('280-drop-over-tasks')
      await h.mouse.up(); await h.waitForTimeout(700)
      say('280 drop notice', await h.evaluate(() => document.querySelector('[data-sonner-toast]')?.textContent))
      say('280 projects after', JSON.stringify((await v('tasks')).filter((one) => [a.id, b.id, d.id].includes(one.id)).map((one) => one.projectId ?? null)))
    }
  }

  // 282: two tasks into Maybe, picked, brought back together.
  tasks = (await v('tasks')).filter((one) => one.status === 'open' && !one.recurrence && !one.heldAt)
  const at = new Date().toISOString()
  for (const one of tasks.slice(3, 6)) await v('task:hold', one.id, at)
  await c.go('alltasks'); await h.waitForTimeout(1000)
  await h.locator('[data-on-hold]').click(); await h.waitForTimeout(500)
  await h.locator('[data-on-hold]').click({ button: 'right' }); await h.waitForTimeout(400)
  await shot('282-maybe-heading-menu')
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  const held = tasks.slice(3, 5)
  await h.locator(`[data-task-row][data-id="${held[0].id}"] [data-row]`).click({ modifiers: ['Meta'] })
  await h.locator(`[data-task-row][data-id="${held[1].id}"] [data-row]`).click({ modifiers: ['Meta'] }); await h.waitForTimeout(400)
  say('282 bar', await h.evaluate(() => document.querySelector('[data-bring-back-picked]')?.textContent))
  await shot('282-picked-bar')
  await h.locator(`[data-task-row][data-id="${held[0].id}"] [data-row]`).click({ button: 'right' }); await h.waitForTimeout(400)
  await shot('282-picked-menu')
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  await h.locator('[data-bring-back-picked]').click(); await h.waitForTimeout(700)
  say('282 notice', await h.evaluate(() => document.querySelector('[data-sonner-toast]')?.textContent))
  await shot('282-brought-back')

  // 268: some done this week, last week and months ago; Done opened.
  tasks = (await v('tasks')).filter((one) => one.status === 'open' && !one.recurrence && !one.heldAt)
  const days = [0, 1, 8, 9, 40, 70, 100]
  for (const [i, one] of tasks.slice(6, 6 + days.length).entries()) await v('task:save', one.id, { status: 'done', completedAt: new Date(Date.now() - days[i] * 86400000).toISOString() })
  await c.go('alltasks'); await h.waitForTimeout(1000)
  await h.locator('[data-done-fold]').click(); await h.waitForTimeout(600)
  await h.evaluate(() => document.querySelector('[data-done-fold]')?.scrollIntoView({ block: 'start' })); await h.waitForTimeout(400)
  say('268 parts', await h.evaluate(() => [...document.querySelectorAll('[data-done-part]')].map((one) => one.textContent)), 'earlier', await h.evaluate(() => document.querySelector('[data-done-earlier]')?.textContent))
  await shot('268-done-weeks')
  if (await h.locator('[data-done-earlier]').count()) { await h.locator('[data-done-earlier]').click(); await h.waitForTimeout(500) }
  await shot('268-done-earlier')

  // 276: one tick, frames every 50 ms on Today.
  await c.go('today'); await h.waitForTimeout(1200)
  const tick = h.locator('[data-task-row]:not([data-done-today]) [data-task-tick]').first()
  if (await tick.count()) {
    await tick.click()
    for (let i = 0; i < 20; i++) { await shot(`276-tick-${String(i).padStart(2, '0')}`); await h.waitForTimeout(50) }
  } else say('276 SKIP: no open task on Today')
  say('errors', JSON.stringify(c.errors?.slice?.(0, 5)))
} finally {
  await c.close()
}
