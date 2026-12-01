// Four leftovers from 30 Nov (work-waiting items 276, 285, 287, 223), each walked as a person would, with pictures.
//   1. An everyday user ticks a task off on Home and in Everything: it fills and is struck, holds, then fades as its room
//      closes, and is saved only after (item 276's rest).
//   2. A first-timer on a task's page looks for its menu: a "…" beside the ✕ opens the row's own menu, in islands (285).
//   3. A power user in a narrow window carries a subtask a little left to make it a task of its own: the split's places
//      stay down over the list's rows, and come up only past the list's left edge (287).
//   4. Someone drags a row in the Inbox, sorted Newest: nothing reorders (no line, no room), the sort stays Newest (223).
// Run: qa/run-one.sh out-gate zz-leftovers QA_SHOTS=/tmp/zz
// Every loop is capped; the app is closed (and killed) at the end whatever happens.
import fs from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'

const SHOTS = process.env.QA_SHOTS || ''
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })
let passed = 0
let failed = 0
const check = (name, ok, said = '') => (ok ? (passed++, console.log(`PASS ${name}`)) : (failed++, console.log(`FAIL ${name} ${said}`)))
const c = await sandbox({ width: 1200, height: 800 })
const { h, v, go, size } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && (await h.screenshot({ path: `${SHOTS}/${name}.png` }))
const film = async (name, frames = 16) => { if (SHOTS) for (let i = 0; i < frames; i++) { await h.screenshot({ path: `${SHOTS}/${name}-${String(i).padStart(2, '0')}.png` }); await wait(50) } }
const task = async (id) => (await v('tasks')).find((one) => one.id === id)

try {
  // 1. Ticking off on Home and in Everything.
  // Home shows only the first few open tasks: ticked there is whichever task Home leads with, not one made for the walk.
  const allTask = (await v('task:add', 'Return the library books', undefined, true)).id
  await h.reload(); await wait(1500)
  await go('home'); await wait(900)
  const homeTask = await h.evaluate(() => document.querySelector('[data-drag-open^="task:"]')?.getAttribute('data-drag-open')?.slice(5) ?? null)
  for (const [where, id, view] of [['Home', homeTask, 'home'], ['Everything', allTask, 'all']]) {
    await go(view); await wait(900)
    // The tick beside the row: the nearest one round it, walking out from the row (capped at 6 steps).
    const tickAt = (id) => h.evaluate((id) => {
      let node = id && document.querySelector(`[data-drag-open="task:${id}"], [data-row][data-id="${id}"]`)
      for (let i = 0; node && i < 6; i++, node = node.parentElement) {
        const tick = node.querySelector('[data-task-tick]')
        if (tick) { tick.scrollIntoView({ block: 'center' }); const r = tick.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }
      }
      return null
    }, id)
    if (!(await tickAt(id))) { check(`${where}: the task's tick is on show`, false, String(id)); continue }
    await wait(300)
    const spot = await tickAt(id)
    await h.mouse.click(spot.x, spot.y)
    await wait(120)
    const early = await h.evaluate((id) => {
      const row = document.querySelector(`[data-drag-open="task:${id}"], [data-row][data-id="${id}"]`)
      const leaving = row?.closest('.mf-tick-leave')
      return { leaving: !!leaving, struck: !!row?.querySelector('.mf-strike, [class*="line-through"]'), opacity: leaving ? Number(getComputedStyle(leaving).opacity) : 1 }
    }, id)
    // Read at once, before the frames are taken (each takes a while): the save waits for the 640ms motion.
    const saved = (await task(id))?.status
    await film(`1-${where.toLowerCase()}-tick`)
    check(`${where}: ticked, the row is filled, struck and on its way out, still fully seen at first`, early.leaving && early.struck && early.opacity > 0.9, JSON.stringify(early))
    check(`${where}: not saved until the motion has played`, saved === 'open', saved)
    await wait(1200)
    const gone = await h.evaluate((id) => !document.querySelector(`[data-drag-open="task:${id}"], [data-row][data-id="${id}"]`), id)
    check(`${where}: then saved done and gone from the list, never back unticked`, (await task(id))?.status === 'done' && gone, `${(await task(id))?.status} gone ${gone}`)
  }

  // 2. The task page's "…".
  const pageTask = (await v('task:add', 'Write to the archivist', undefined, true)).id
  await h.reload(); await wait(1500); await go('alltasks'); await wait(900)
  await h.locator(`[data-task-row][data-id="${pageTask}"]`).first().click(); await wait(900)
  const more = h.locator('[data-task-page-more]').first()
  check('Task page: a "…" sits beside its ✕', (await more.count()) === 1)
  if (await more.count()) {
    const [m, x] = await Promise.all([more.boundingBox(), h.locator('[data-close-beside]').first().boundingBox()])
    check('Task page: the "…" is the ✕\'s size and level, just left of it', !!m && !!x && Math.abs(m.y - x.y) < 2 && Math.abs(m.height - x.height) < 1 && x.x - (m.x + m.width) < 12, JSON.stringify({ m, x }))
    await more.click(); await wait(500)
    await shot('2-task-page-menu')
    const menu = await h.evaluate(() => document.querySelector('[role="menu"]')?.textContent ?? '')
    check('Task page: the menu is the row\'s own, in islands (When, Priority, Do, Move, Share, the Bin)', ['When', 'Priority', 'Do', 'Move', 'Share', 'Move to the Bin'].every((word) => menu.includes(word)), menu.slice(0, 200))
    check('Task page: no "Open" line for the task already open', !/(^|[^a-z])Open↵/.test(menu.replace(/\s/g, '')), menu.slice(0, 200))
    await h.keyboard.press('Escape'); await wait(300)
  }

  // 3. A narrow window: outdent a subtask without the split's places coming up.
  const parent = (await v('task:add', 'Plan the garden', undefined, true)).id
  const child = (await v('task:add', 'Measure the beds', undefined, true)).id
  await v('task:save', child, { stepOf: parent })
  await size(760, 700); await h.reload(); await wait(1500); await go('today'); await wait(1000)
  const row = h.locator(`[data-task-row][data-id="${child}"]`).first()
  await row.scrollIntoViewIfNeeded()
  const box = await row.boundingBox()
  const geo = await h.evaluate(() => ({ list: document.querySelector('[data-task-list]')?.getBoundingClientRect().left ?? null, page: document.querySelector('[data-split-area]')?.getBoundingClientRect().left ?? null }))
  const split = () => h.evaluate(() => ({ zones: document.querySelectorAll('[data-split-zone]').length, split: 'splitDrag' in document.documentElement.dataset }))
  if (box && geo.list !== null) {
    const y = box.y + box.height / 2
    await h.mouse.move(box.x + 60, y); await h.mouse.down()
    for (let i = 1; i <= 6; i++) { await h.mouse.move(box.x + 60, y + i * 2); await wait(30) }
    // A little left: past its own tree line, still over the list's rows.
    const aim = Math.max(geo.list + 6, box.x - 16)
    for (let i = 1; i <= 8; i++) { await h.mouse.move(box.x + 60 - ((box.x + 60 - aim) * i) / 8, y + 12); await wait(30) }
    await wait(300); await shot('3-outdent-in-list')
    const inside = await split()
    check(`Narrow: over the list's rows (list left ${Math.round(geo.list)}, page left ${Math.round(geo.page ?? 0)}, pointer ${Math.round(aim)}), no split places`, !inside.zones && !inside.split, JSON.stringify(inside))
    // Past the list's own left edge, to the window's: now the places come up.
    for (let i = 1; i <= 6; i++) { await h.mouse.move(aim - ((aim - Math.max(2, (geo.page ?? 0) + 4)) * i) / 6, y + 12); await wait(40) }
    await wait(300); await shot('3-past-list-edge')
    const outside = await split()
    check('Narrow: past the list\'s left edge, the split\'s places come up', outside.split, JSON.stringify(outside))
    await h.keyboard.press('Escape'); await wait(200); await h.mouse.up(); await wait(800)
  } else check('Narrow: the subtask and its list are on show', false, JSON.stringify(geo))
  await size(1200, 800)

  // 4. Inbox sorted Newest: a drag does not reorder.
  await go('inbox'); await wait(1000)
  const order = () => h.evaluate(() => [...document.querySelectorAll('[data-pane] [data-row][data-id]')].map((one) => one.dataset.id).slice(0, 8).join())
  const before = await order()
  const first = h.locator('[data-pane] [data-row][data-id]').first()
  const fb = await first.boundingBox()
  if (fb) {
    await h.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2); await h.mouse.down()
    for (let i = 1; i <= 10; i++) { await h.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2 + i * 14); await wait(30) }
    await wait(200); await shot('4-inbox-newest-carry')
    const mid = await h.evaluate(() => ({ dragging: 'dragging' in document.documentElement.dataset, held: document.querySelectorAll('[data-sortable-id][data-held]').length }))
    check('Inbox, Newest: carried down the list, no reorder (no held row, no line, no room)', !mid.dragging && !mid.held, JSON.stringify(mid))
    await h.mouse.up(); await wait(900)
    check('Inbox, Newest: let go, the order is unchanged', (await order()) === before, `${before} -> ${await order()}`)
    await shot('4-inbox-after')
  } else check('Inbox: a row is on show', false)
} catch (error) {
  check('the walk ran to its end', false, String(error).slice(0, 300))
} finally {
  if (c.errors.length) console.log(c.errors.slice(0, 5).join('\n'))
  console.log(`zz-leftovers: ${passed} passed, ${failed} failed`)
  await c.close()
  process.exit(failed ? 1 : 0)
}
