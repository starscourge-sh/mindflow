// A look script for work list 278, 279 and 274 plus the project path (helper, 30 Nov). An everyday Todoist user with a
// few tasks tagged #health: on a project's "…" menu, “Gathers a tag…”, types "health", and the loose ones file
// themselves in (one already in another project is offered with “Gather them”); a task typed later with #health lands
// there too; the page says "Gathers #health". Then the project page's path ("Projects › Body › Sleep"), ⌘↑ up a step,
// the lit “Projects” tab back to the list; the tab strip's mark for a project; a board card with long chips. Frames to
// QA_SHOTS, read by eye.
//
//   cp -cR <seeded sandbox> <copy>
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_SHOTS=/tmp/zz node qa/zz-projects.mjs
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
const shot = async (name) => shots && h.screenshot({ path: `${shots}/${name}.png` })
const until = async (ask) => { for (let i = 0; i < 50; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
const task = async (id) => (await c.v('tasks')).find((one) => one.id === id)
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  // 278: three loose tasks with #health, one in another project, one without.
  const body = await c.v('projects:make', 'Body', null)
  const other = await c.v('projects:make', 'Errands', null)
  const loose = []
  for (const words of ['Book a dentist #health', 'Walk 30 minutes #health', 'Stretch before bed #health/sleep']) loose.push((await c.v('task:add', words)).id)
  const away = (await c.v('task:add', 'Buy vitamins #health')).id
  await c.v('projects:file', [away], other)
  const plain = (await c.v('task:add', 'Return the library book')).id
  await c.send('project', body)
  await wait(1500)
  await h.locator('[data-project-head-more]').click()
  await h.getByRole('menuitem', { name: /Gathers a tag/ }).click()
  const field = h.locator('[data-ask] input').first()
  check('“Gathers a tag…” asks which tag', await until(() => field.isVisible()))
  await field.fill('health')
  await h.keyboard.press('Enter')
  await until(async () => (await task(loose[0]))?.projectId === body)
  const ins = await Promise.all(loose.map(task))
  check('the three loose #health tasks filed themselves in Body', ins.every((one) => one?.projectId === body), ins.map((one) => one?.projectId).join())
  check('their tag kept', ins.every((one) => /#health/.test(one?.title ?? '')))
  check('the one in Errands stayed there', (await task(away))?.projectId === other)
  check('the untagged one stayed loose', !(await task(plain))?.projectId)
  const notice = await said()
  check('the notice offers the one in another project', /in other projects/.test(notice), notice)
  await shot('278-gathered')
  check('the page says what it gathers', await until(() => h.locator('[data-project-gathers="health"]').isVisible()))
  await shot('278-head')
  await h.getByRole('button', { name: 'Gather them' }).click()
  check('“Gather them” brings the Errands one in', await until(async () => (await task(away))?.projectId === body))
  // Typed later, anywhere: it files itself.
  const later = (await c.v('task:add', 'Drink more water #health')).id
  check('a task tagged later files itself in Body', await until(async () => (await task(later))?.projectId === body))
  await shot('278-later')

  // The path: a sub-project's page reads "Projects › Body", ⌘↑ goes up, the lit "Projects" tab goes to the list.
  const sleep = await c.v('projects:make', 'Sleep', body)
  await c.send('project', sleep)
  await wait(1200)
  const path = (await h.locator('[data-project-path]').innerText()).replace(/\s+/g, ' ')
  check('the sub-project shows "Projects › Body"', /Projects.*Body/.test(path), path)
  await shot('path-sub')
  const edges = await h.evaluate(() => ['[data-project-path]', '[data-project-head] .group\\/head'].map((one) => Math.round(document.querySelector(one)?.getBoundingClientRect().left ?? -1)))
  console.log(`edges: path ${edges[0]}, name row ${edges[1]}`)
  await h.keyboard.press('Meta+ArrowUp')
  check('⌘↑ goes up to Body', await until(() => h.locator(`[data-project-head="${body}"]`).isVisible()))
  await shot('path-up')
  // 279: the tab wears the project's mark, not Tasks' tick.
  const tabSvg = await h.evaluate(() => document.querySelector('[data-tab-on] svg')?.outerHTML.slice(0, 120) ?? '')
  console.log(`tab mark: ${tabSvg}`)
  await shot('279-tab')
  await h.locator('[data-list-tabs] [data-chip="projects"]').click()
  check('the lit “Projects” tab goes back to the list', await until(() => h.locator('[data-projects-page]').isVisible()))
  await shot('projects-list')
  await h.keyboard.press('Meta+BracketLeft')
  check('Back returns to the project', await until(() => h.locator(`[data-project-head="${body}"]`).isVisible()))

  // 274: a card with a late day, a long link and a length.
  const long = (await c.v('task:add', 'extract feature requests from the long thread')).id
  await c.v('projects:file', [long], body)
  await c.v('task:save', long, { due: new Date(Date.now() - 3 * 86400000).toISOString(), link: 'https://example.com/a-very-long-page-name-that-goes-on-and-on-forever', estimate: 45 }).catch(() => undefined)
  await c.send('project', body)
  await wait(1000)
  await h.locator('[data-project-look="board"]').click()
  await wait(1200)
  const card = h.locator(`[data-task-card="${long}"]`)
  const fit = await card.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const out = [...node.querySelectorAll('[data-task-meta] > *')].filter((one) => one.getBoundingClientRect().right > box.right + 1).length
    const date = node.querySelector('[data-task-when]')
    return { out, dateLines: date ? Math.round(date.getBoundingClientRect().height / parseFloat(getComputedStyle(date).lineHeight || '16')) : 0 }
  }).catch(() => null)
  check('no chip runs past the card', fit?.out === 0, JSON.stringify(fit))
  check('the date stays on one line', !fit || fit.dateLines <= 1, JSON.stringify(fit))
  await card.screenshot({ path: shots ? `${shots}/274-card.png` : '/dev/null' }).catch(() => undefined)
  await shot('274-board')
  const errors = c.errors.filter((one) => !/ERR_FILE_NOT_FOUND|status of 404/.test(one))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
