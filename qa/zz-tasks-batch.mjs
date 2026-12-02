// Lead's look for the task-lists batch (items 286 + 281 open points, 297, 302, 298, 314), on the sandbox, as an
// everyday user: each part drives the real app and takes frames. Item 298 is a look only (its cause is not fixed yet):
// it films a row carried to just above a tall task and reports where the room is drawn against that task.
//   QA_SHOTS=/tmp/shots QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/zz-tasks-batch.mjs
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const SHOTS = process.env.QA_SHOTS ?? '/tmp/zz-tasks-batch'
mkdirSync(SHOTS, { recursive: true })
const c = await sandbox({ width: 1600, height: 900 })
const { h, v } = c
let failed = 0
const check = (name, ok, said = '') => (ok ? console.log(`PASS  ${name}`) : (failed++, console.log(`FAIL  ${name}  ${said}`)))
const shot = (name) => h.screenshot({ path: join(SHOTS, `${name}.png`) })
const wait = (ms) => h.waitForTimeout(ms)
const task = async (id) => (await v('tasks')).find((one) => one.id === id)
const kidsOf = async (id) => (await v('tasks')).filter((one) => one.stepOf === id && one.status !== 'dropped')
const isToday = (iso) => !!iso && new Date(iso).toDateString() === new Date().toDateString()
const row = (id) => h.locator(`[data-task-row][data-id="${id}"]`).first()
const center = (id) => h.evaluate((one) => document.querySelector(`[data-task-row][data-id="${one}"]`)?.scrollIntoView({ block: 'center' }), id)
try {
  await v('settings:set', { sounds: false, hintRate: 0 })

  // --- 286: a task moved to another project takes its light subtasks with it (none left behind as tasks of their own).
  const home = await v('projects:make', 'Garden', null)
  const away = await v('projects:make', 'Shed', null)
  const parent = await v('task:add', 'Repot the fig')
  await v('projects:file', [parent.id], home)
  await v('task:save', parent.id, { subtasks: [{ text: 'buy compost', done: false }, { text: 'find the big pot', done: false }] })
  await v('projects:file', [parent.id], away)
  const moved = await kidsOf(parent.id)
  check('286: moved to "Shed", its light subtasks go too and stay light', moved.length === 2 && moved.every((one) => one.projectId === away && one.light === 1), JSON.stringify(moved.map((one) => [one.title, one.projectId, one.light])))

  // --- 286: ticking a task finishes every open subtask, even ones its list is not showing.
  const tick = await v('task:add', 'Clear the gutters today')
  await v('task:save', tick.id, { subtasks: [{ text: 'ladder', done: false }, { text: 'gloves', done: false }] })
  // --- 286: a light subtask carried out into Today's part takes today.
  const carry = await v('task:add', 'Pack the picnic today')
  await v('task:save', carry.id, { subtasks: [{ text: 'blanket', done: false }] })
  const below = await v('task:add', 'Call the vet today')
  await c.go('today'); await wait(1500)
  await center(carry.id); await wait(400)
  await row(carry.id).locator('[data-kids-fold]').first().click(); await wait(600)
  const [light] = await kidsOf(carry.id)
  const from = await h.locator(`[data-task-row][data-id="${light.id}"] [data-title]`).first().boundingBox()
  const next = await row(below.id).boundingBox()
  if (from && next) {
    await h.mouse.move(from.x + 10, from.y + from.height / 2); await h.mouse.down()
    await h.mouse.move(from.x + 10, from.y + from.height / 2 + 8, { steps: 3 }); await wait(150)
    await h.mouse.move(next.x + 6, next.y + next.height * 0.2, { steps: 16 }); await wait(500)
    await shot('286-carrying-out')
    await h.mouse.up(); await wait(1200)
    const out = await task(light.id)
    await shot('286-carried-out')
    check('286: a light subtask carried out into Today is a task of its own, due today, and still on Today', !!out && !out.stepOf && isToday(out.dueAt) && (await row(light.id).count()) === 1, JSON.stringify({ stepOf: out?.stepOf, due: out?.dueAt }))
  } else check('286: carry out', false, 'rows not found')
  await center(tick.id); await wait(300)
  await row(tick.id).locator('[data-task-tick]').first().click(); await wait(1600)
  const ticked = await kidsOf(tick.id)
  check('286: ticking the task ticks its two subtasks too', ticked.length === 2 && ticked.every((one) => one.status === 'done'), JSON.stringify(ticked.map((one) => one.status)))

  // --- 297: "Write out my day" is gone from Today's "…" and ⌘K; a click under the list still starts a line.
  await h.locator('[data-page] header [aria-label="More"]').last().click(); await wait(400)
  await shot('297-more-menu')
  check('297: Today\'s "…" has no "Write out my day"', (await h.getByRole('menuitem', { name: /Write out my day/ }).count()) === 0)
  await h.keyboard.press('Escape'); await wait(300)
  await h.keyboard.press('Meta+k'); await wait(300)
  await h.keyboard.type('Write out my day', { delay: 15 }); await wait(600)
  await shot('297-command-k')
  check('297: ⌘K offers no "Write out my day"', (await h.getByText('Write out my day', { exact: true }).count()) === 0)
  await h.keyboard.press('Escape'); await wait(300)
  await h.locator('[data-write-here]').first().click(); await wait(800)
  check('297: a click under Today\'s list still opens a line to write in', (await h.locator('[data-write-line]').count()) > 0)
  await h.keyboard.press('Escape'); await wait(300)

  // --- 302: "Ticked tasks: Stay until tomorrow" keeps a ticked task in place, filled and struck, out of "to go".
  const stay = await v('task:add', 'Water the ferns today')
  await c.go('today'); await wait(1000)
  await h.locator('[data-display]').first().click(); await wait(400)
  await shot('302-sort-panel')
  check('302: Sort and View offers "Ticked tasks"', (await h.getByText('Ticked tasks', { exact: true }).count()) > 0)
  const tickedField = h.getByText('Ticked tasks', { exact: true }).first().locator('xpath=ancestor::*[.//button][1]').locator('button').first()
  await tickedField.click(); await wait(300)
  await h.getByRole('menuitem', { name: 'Stay until tomorrow' }).first().click(); await wait(300)
  await h.keyboard.press('Escape'); await wait(400)
  const countOf = () => h.evaluate(() => document.querySelector('[data-page] header')?.textContent?.match(/(\d+) to go/)?.[1] ?? '')
  const before = Number(await countOf())
  await center(stay.id); await wait(300)
  await row(stay.id).locator('[data-task-tick]').first().click(); await wait(2000)
  await shot('302-stays-struck')
  const after = Number(await countOf())
  check('302: ticked, it is done and stays in its place', (await task(stay.id))?.status === 'done' && (await row(stay.id).count()) === 1)
  check('302: "to go" goes down by one', after === before - 1, `${before} then ${after}`)
  // Back to leaving: the next one ticked leaves.
  await h.locator('[data-display]').first().click(); await wait(400)
  await h.getByText('Ticked tasks', { exact: true }).first().locator('xpath=ancestor::*[.//button][1]').locator('button').first().click(); await wait(300)
  await h.getByRole('menuitem', { name: 'Leave the list' }).first().click(); await wait(300)
  await h.keyboard.press('Escape'); await wait(600)
  check('302: "Leave the list" again: the ticked one is gone from Today', (await row(stay.id).count()) === 0)

  // --- 298 (look only): a row carried from below to just above a tall task (its "What now?" panel showing).
  const tall = await v('task:add', 'Solo founder playbook prep today')
  await v('task:save', tall.id, { rollovers: 9, subtasks: [{ text: 'outline', done: false }] })
  const mover = await v('task:add', 'Set up polar today')
  await c.go('today'); await wait(1500)
  await center(tall.id); await wait(400)
  const tallBox = await row(tall.id).boundingBox()
  const moverBox = await row(mover.id).boundingBox()
  if (tallBox && moverBox) {
    await h.mouse.move(moverBox.x + 40, moverBox.y + moverBox.height / 2); await h.mouse.down()
    await h.mouse.move(moverBox.x + 40, moverBox.y + moverBox.height / 2 - 8, { steps: 3 })
    await h.mouse.move(tallBox.x + 40, tallBox.y + 6, { steps: 20 })
    const rooms = []
    for (let n = 0; n < 12; n++) {
      await wait(50)
      if (n % 3 === 0) await shot(`298-frame-${String(n).padStart(2, '0')}`)
      rooms.push(await h.evaluate((id) => {
        const room = document.querySelector('[data-drop-room]')?.getBoundingClientRect()
        const t = document.querySelector(`[data-sortable-id="${id}"]`)?.getBoundingClientRect()
        return room && t ? { roomTop: Math.round(room.top), roomBottom: Math.round(room.bottom), tallTop: Math.round(t.top), tallBottom: Math.round(t.bottom) } : null
      }, tall.id))
    }
    await h.mouse.up(); await wait(800)
    const over = rooms.filter((one) => one && one.roomBottom > one.tallTop + 2)
    console.log('298 rooms:', JSON.stringify(rooms))
    check('298: the room opens above the tall task, never drawn over it', over.length === 0, JSON.stringify(over[0] ?? null))
  } else check('298: rows found', false)

  // --- 314: a project's board draws folded columns as level headers, name and count side by side.
  const pid = await v('projects:make', 'Work', null)
  const ids = []
  for (const words of ['Draft the brief', 'Send the invoice', 'Book the room']) ids.push((await v('task:add', words)).id)
  await v('projects:file', ids, pid)
  await v('task:done', ids[2])
  await c.send('project', pid); await wait(1500)
  await h.locator('[data-project-look="board"]').click(); await wait(1000)
  for (const name of ['No section', 'Done']) {
    const lane = h.locator('[data-project-board] [data-lane]').filter({ has: h.locator('[data-lane-name]', { hasText: new RegExp(`^${name}$`) }) }).first()
    // Its heading's chevron folds it (the first button in a lane may be a card's, not enabled while it saves).
    await lane.locator('header button').first().click(); await wait(500)
  }
  await shot('314-board-folded')
  const folded = await h.evaluate(() => [...document.querySelectorAll('[data-project-board] [data-lane][data-folded]')].map((one) => {
    const box = one.getBoundingClientRect()
    return { name: one.querySelector('[data-lane-name]')?.textContent, w: Math.round(box.width), h: Math.round(box.height), mode: getComputedStyle(one.querySelector('[data-lane-name]')).writingMode }
  }))
  check('314: two folded columns, each a level header (wider than tall, no taller than an open heading)', folded.length === 2 && folded.every((one) => one.h <= 44 && one.w > one.h && one.mode === 'horizontal-tb'), JSON.stringify(folded))
} finally {
  console.log(`zz-tasks-batch: ${failed ? `${failed} failed` : 'all passed'}; frames in ${SHOTS}`)
  await c.close()
}
