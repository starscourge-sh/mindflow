// Lead's look (items 286 and 281, one kind of subtask), on the sandbox: an everyday user's task with old steps reads as
// subtasks under it with the right count; ticking one; adding one from the task's page; the count folding them shut and
// open; carrying one out between top tasks makes it a task of its own; right-click "Make it a task" does the same.
//   QA_SHOTS=/tmp/shots QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/zz-subtasks.mjs
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const SHOTS = process.env.QA_SHOTS ?? '/tmp/zz-subtasks'
mkdirSync(SHOTS, { recursive: true })
const c = await sandbox({ width: 1600, height: 900 })
const { h, v } = c
let failed = 0
const check = (name, ok, said = '') => (ok ? console.log(`PASS  ${name}`) : (failed++, console.log(`FAIL  ${name}  ${said}`)))
const shot = (name) => h.screenshot({ path: join(SHOTS, `${name}.png`) })
const kidsOf = async (id) => (await v('tasks')).filter((one) => one.stepOf === id && one.status !== 'dropped')
  .sort((a, b) => (a.sortOrder ?? 1e12) - (b.sortOrder ?? 1e12) || a.createdAt.localeCompare(b.createdAt))
const chip = (id) => h.evaluate((one) => document.querySelector(`[data-task-row][data-id="${one}"] [data-kids-fold]`)?.textContent?.trim() ?? '', id)
const kidRows = (id) => h.locator(`[data-task-row][data-subtask-of="${id}"]`).count()
try {
  await v('settings:set', { sounds: false, hintRate: 0 })

  // 1. The sandbox's "Plan the kick" was given three steps (one ticked): now three light subtasks, in order, the tick kept.
  const kick = (await v('tasks')).find((one) => /^Plan the kick/.test(one.title))
  const kickKids = kick ? await kidsOf(kick.id) : []
  check('old steps are light subtasks: words, order and tick kept', kickKids.map((one) => `${one.title}:${one.status}:${one.light}`).join('|') ===
    'Music cue: one minute before:done:1|Fill the bathtub:open:1|Get the van off the bridge:open:1', JSON.stringify(kickKids.map((one) => [one.title, one.status, one.light])))
  check('a light subtask is in its task\'s project and has no day', kickKids.every((one) => !one.dueAt && (one.projectId ?? null) === (kick?.projectId ?? null)))

  // 2. On Today: steps written as the box writes them come in as light subtasks, under the task only, counted "0/3".
  const pack = await v('task:add', 'Pack for the trip today')
  await v('task:save', pack.id, { subtasks: [{ text: 'socks', done: false }, { text: 'charger', done: false }, { text: 'passport', done: false }] })
  const after = await v('task:add', 'Water the plants today')
  // Last on Today (new tasks go at the top), so a top row stands under the task's subtasks to carry one out above.
  await v('task:save', after.id, { sortOrder: 1e9 })
  await c.go('today'); await h.waitForTimeout(1500)
  await h.evaluate((id) => document.querySelector(`[data-task-row][data-id="${id}"]`)?.scrollIntoView({ block: 'center' }), pack.id); await h.waitForTimeout(500)
  await shot('1-today')
  check('the parent\'s count shows "0/3" where the steps\' chip was', (await chip(pack.id)) === '0/3', await chip(pack.id))
  // Light ones stay tucked under the count, as steps did, until it is clicked.
  const tucked = await kidRows(pack.id)
  await h.locator(`[data-task-row][data-id="${pack.id}"] [data-kids-fold]`).first().click(); await h.waitForTimeout(600)
  await shot('1b-unfolded')
  check('tucked under the count at first; clicked, its three subtasks are rows under it on the tree line', tucked === 0 && (await kidRows(pack.id)) === 3, `${tucked} then ${await kidRows(pack.id)}`)
  const top = await h.evaluate(() => [...document.querySelectorAll('[data-task-row]:not([data-subtask-of])')].map((one) => one.querySelector('[data-title]')?.textContent))
  check('no light subtask stands on its own in Today', !top.some((one) => ['socks', 'charger', 'passport'].includes(one ?? '')), top.join(' / '))
  const tickBox = await h.locator(`[data-task-row][data-subtask-of="${pack.id}"] [data-task-tick]`).first().boundingBox()
  check('a light subtask\'s circle is the small one', !!tickBox && tickBox.width <= 15, JSON.stringify(tickBox))
  check('the old square step boxes are gone', (await h.locator('[data-step-row]').count()) === 0)

  // 3. Ticking one: done, struck, still under its task, the count "1/3".
  await h.locator(`[data-task-row][data-subtask-of="${pack.id}"] [data-task-tick]`).first().click(); await h.waitForTimeout(1200)
  await shot('2-ticked')
  check('ticking a subtask: done, still under its task, the count "1/3"', (await chip(pack.id)) === '1/3' && (await kidRows(pack.id)) === 3 && (await kidsOf(pack.id))[0]?.status === 'done', `${await chip(pack.id)}, ${await kidRows(pack.id)} rows`)

  // 4. The count folds them shut and open again.
  await h.locator(`[data-task-row][data-id="${pack.id}"] [data-kids-fold]`).first().click(); await h.waitForTimeout(600)
  const shutRows = await kidRows(pack.id)
  await shot('3-folded')
  await h.locator(`[data-task-row][data-id="${pack.id}"] [data-kids-fold]`).first().click(); await h.waitForTimeout(600)
  check('the count folds the subtasks shut and open', shutRows === 0 && (await kidRows(pack.id)) === 3, `${shutRows} then ${await kidRows(pack.id)}`)

  // 5. From the task's page (folded open again on coming back: the fold is the list's own, kept while it is open): "Add a subtask" makes a light one, last; back on Today the count is "1/4".
  await c.send('task', pack.id); await h.waitForTimeout(1500)
  await h.locator('[data-subtask-new]').first().click()
  await h.keyboard.type('adapter'); await h.keyboard.press('Enter'); await h.waitForTimeout(800)
  await shot('4-page')
  const four = await kidsOf(pack.id)
  check('the page\'s Subtasks adds a light subtask, last', four.map((one) => one.title).join('|') === 'socks|charger|passport|adapter' && four[3]?.light === 1, four.map((one) => one.title).join('|'))
  await h.keyboard.press('Escape'); await c.go('today'); await h.waitForTimeout(1500)
  await h.evaluate((id) => document.querySelector(`[data-task-row][data-id="${id}"]`)?.scrollIntoView({ block: 'center' }), pack.id); await h.waitForTimeout(500)
  check('the list\'s count follows: "1/4"', (await chip(pack.id)) === '1/4', await chip(pack.id))
  if (!(await kidRows(pack.id))) { await h.locator(`[data-task-row][data-id="${pack.id}"] [data-kids-fold]`).first().click(); await h.waitForTimeout(600) }

  // 6. Carried out: the last subtask let go left of the tree line, just above the next top task, is a task of its own.
  const last = four[3]
  const from = await h.locator(`[data-task-row][data-id="${last.id}"] [data-title]`).first().boundingBox()
  // The next top row under it that is not one of today's three: a slot of the three takes a drop on itself, never beside it.
  const nextId = await h.evaluate((kid) => {
    const rows = [...document.querySelectorAll('[role="main"] [data-task-row]')]
    const at = rows.findIndex((one) => one.getAttribute('data-id') === kid)
    return rows.slice(at + 1).find((one) => !one.hasAttribute('data-subtask-of') && !one.querySelector('[data-three]'))?.getAttribute('data-id') ?? null
  }, last.id)
  const next = nextId ? await h.locator(`[data-task-row][data-id="${nextId}"]`).first().boundingBox() : null
  // Aimed at that row's tick, where its ink starts: the row's own padding left of it is the room the split's places
  // keep in a narrow list (split-drop.tsx inkOf), and with the task's page open beside it the list is narrow.
  const tickAt = nextId ? await h.locator(`[data-task-row][data-id="${nextId}"] [data-task-tick]`).first().boundingBox() : null
  if (from && next) {
    await h.mouse.move(from.x + 10, from.y + from.height / 2); await h.mouse.down()
    await h.mouse.move(from.x + 10, from.y + from.height / 2 + 8, { steps: 3 }); await h.waitForTimeout(150)
    // Left of the subtasks' line (the row's own left edge), at the top of the next top task.
    await h.mouse.move((tickAt?.x ?? next.x + 20) + 4, next.y + next.height * 0.2, { steps: 16 }); await h.waitForTimeout(500)
    const card = await h.evaluate(() => document.querySelector('[data-carried-card]')?.textContent ?? '')
    await shot('5-carrying')
    await h.mouse.up(); await h.waitForTimeout(1200)
    const out = (await v('tasks')).find((one) => one.id === last.id)
    await shot('6-carried-out')
    check('carried out between top tasks, a light subtask is a task of its own', !!out && !out.stepOf, `stepOf ${out?.stepOf}, card "${card}"`)
    check('its task\'s count goes down: "1/3"', (await chip(pack.id)) === '1/3', await chip(pack.id))
  } else check('carry out', false, 'rows not found')

  // 7. Power user on the menu: right-click a subtask, "Make it a task"; Undo puts it back under.
  const second = (await kidsOf(pack.id))[1]
  await h.locator(`[data-task-row][data-id="${second.id}"] [data-title]`).first().click({ button: 'right' }); await h.waitForTimeout(400)
  await h.getByRole('menuitem', { name: /^Make it a task/ }).first().click(); await h.waitForTimeout(1000)
  check('right-click "Make it a task": out from under its task', !(await v('tasks')).find((one) => one.id === second.id)?.stepOf)
  await shot('7-made-a-task')
  await h.getByRole('button', { name: /^Undo/ }).first().click(); await h.waitForTimeout(1000)
  check('Undo puts it back under its task', (await v('tasks')).find((one) => one.id === second.id)?.stepOf === pack.id)
} finally {
  console.log(`zz-subtasks: ${failed ? `${failed} failed` : 'all passed'}; frames in ${SHOTS}`)
  await c.close()
}
