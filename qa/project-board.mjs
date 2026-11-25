// A project's sections and its board (main/projects.ts, projects-view.tsx, project-board.tsx), as an everyday Todoist
// user meets them: in a project with a few tasks, "Add section" three times, each named in place ("To do", "Doing",
// "Done soon"); in List the tasks sit under no heading, the sections under theirs. Then "Board" in the List | Board
// switch: a column per section, "No section" first, "Done" last. A card carried onto "Doing" goes into it (said, ⌘Z
// takes it back); a card carried onto "Done" is ticked off (⌘Z opens it again). Left for Today and opened again, and
// after a reload, the project is still on its board. Frames go to QA_SHOTS.
//
//   cp -cR <seeded sandbox> <copy>
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/project-board.mjs
import { loadavg } from 'os'
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1280, height: 820 })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
const said = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent?.trim()).filter(Boolean).join(' | '))
const shot = async (name) => shots && c.both(`${shots}/${name}`)
// Asked again until it holds, for at most 5 s.
const until = async (ask) => { for (let i = 0; i < 50; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
const task = async (id) => (await c.v('tasks')).find((one) => one.id === id)
// The app's one carry: pressed, moved in small steps, rested, let go.
const carry = async (from, to) => {
  await to.scrollIntoViewIfNeeded()
  await wait(200)
  const a = await from.boundingBox()
  const b = await to.boundingBox()
  await h.mouse.move(a.x + 40, a.y + 14)
  await h.mouse.down()
  for (let i = 1; i <= 14; i++) await (h.mouse.move(a.x + 40 + (b.x + 60 - a.x - 40) * (i / 14), a.y + 14 + (b.y + 30 - a.y - 14) * (i / 14)), wait(30))
  await wait(250)
  if (shots) await h.screenshot({ path: `${shots}/carry-${Date.now()}.png` })
  await h.mouse.up()
  await wait(700)
}
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  // A project with four tasks, as one already has after a week of use.
  const pid = await c.v('projects:make', 'Kitchen', null)
  const ids = []
  for (const words of ['Measure the wall', 'Pick a worktop', 'Call the plumber', 'Order tiles']) ids.push((await c.v('task:add', words)).id)
  await c.v('projects:file', ids, pid)
  await c.send('project', pid)
  await wait(1500)

  // Three sections, each named where it appears.
  for (const name of ['To do', 'Doing', 'Done soon']) {
    await h.locator('[data-section-new]').click()
    const field = h.locator('[data-task-section-name]')
    check(`"Add section" names "${name}" in place`, await until(() => field.isVisible()))
    await field.fill(name)
    await h.keyboard.press('Enter')
    await until(async () => (await c.v('projects:sections')).some((one) => one.project === pid && one.name === name))
  }
  const sections = (await c.v('projects:sections')).filter((one) => one.project === pid)
  check('three sections, in the order made', sections.map((one) => one.name).join() === 'To do,Doing,Done soon', sections.map((one) => one.name).join())
  check('in List, each section is a heading', await until(async () => (await h.locator('[data-task-section]').count()) === 3))
  await shot('list-sections')

  // Board, from the switch at the line's right.
  await h.locator('[data-project-look="board"]').click()
  await wait(900)
  const lanes = await h.locator('[data-project-board] [data-lane-name]').allTextContents()
  check('Board: "No section" first, the sections, "Done" last', lanes.join() === 'No section,To do,Doing,Done soon,Done', lanes.join())
  await shot('board')
  const doing = sections.find((one) => one.name === 'Doing').id

  // A card carried onto "Doing" goes into it; ⌘Z takes it back.
  await carry(h.locator(`[data-task-card="${ids[0]}"]`), h.locator('[data-project-board] [data-lane]').nth(2))
  check('carried onto "Doing", it is in that section', await until(async () => (await task(ids[0]))?.taskSection === doing), (await task(ids[0]))?.taskSection)
  check('said where it went', /Doing/.test(await said()), await said())
  await h.keyboard.press('Meta+z')
  check('⌘Z takes it back out of "Doing"', await until(async () => !(await task(ids[0]))?.taskSection))
  check('and the card stands in "No section" again', await until(async () => (await h.locator('[data-project-board] [data-lane]').nth(0).locator(`[data-task-card="${ids[0]}"]`).count()) === 1))

  // A card carried onto "Done" is ticked off; ⌘Z opens it again. "Done" is past the board's right edge: the card is held
  // there until the columns scroll along, as a person waits at the edge, then let go over "Done".
  {
    const strip = await h.locator('[data-board-strip]').boundingBox()
    const a = await h.locator(`[data-task-card="${ids[1]}"]`).boundingBox()
    await h.mouse.move(a.x + 40, a.y + 14)
    await h.mouse.down()
    const [ex, ey] = [strip.x + strip.width - 12, a.y + 40]
    for (let i = 1; i <= 14; i++) await (h.mouse.move(a.x + 40 + (ex - a.x - 40) * (i / 14), a.y + 14 + (ey - a.y - 14) * (i / 14)), wait(30))
    for (let i = 0; i < 30 && !(await h.locator('[data-project-board] [data-lane]').nth(4).isVisible()); i++) await wait(100)
    await wait(900)
    const done = await h.locator('[data-project-board] [data-lane]').nth(4).boundingBox()
    for (let i = 1; i <= 8; i++) await (h.mouse.move(ex + (done.x + 60 - ex) * (i / 8), ey + (done.y + 30 - ey) * (i / 8)), wait(30))
    await wait(250)
    if (shots) await h.screenshot({ path: `${shots}/carry-done.png` })
    await h.mouse.up()
    await wait(700)
  }
  check('carried onto "Done", it is done', await until(async () => (await task(ids[1]))?.status === 'done'))
  check('it shows in the Done column', await until(async () => (await h.locator('[data-project-board] [data-lane]').nth(4).locator(`[data-task-card="${ids[1]}"]`).count()) === 1))
  await h.keyboard.press('Meta+z')
  check('⌘Z opens it again', await until(async () => (await task(ids[1]))?.status === 'open'))

  // Keys, as a power user moves about: → to the next column, ↓ along it, Space ticks.
  await h.locator('[data-project-board]').focus()
  await h.keyboard.press('ArrowDown')
  check('↓ puts the cursor on a card', await until(async () => (await h.locator('[data-project-board] [data-board-cursor]').count()) === 1))

  // Left and opened again, then after a reload: still on its board.
  await c.go('today')
  await c.send('project', pid)
  await wait(1200)
  check('opened again, the project is still on its board', await until(() => h.locator('[data-project-board]').isVisible()))
  await h.reload()
  await wait(2500)
  await c.send('project', pid)
  await wait(1500)
  check('after a reload too', await until(() => h.locator('[data-project-board]').isVisible()))
  const errors = c.errors.filter((one) => !/ERR_FILE_NOT_FOUND|status of 404/.test(one))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
