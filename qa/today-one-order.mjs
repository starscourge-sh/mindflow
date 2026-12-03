// An everyday user's Today, read in its three places (the owner, 3 Dec, Tasks' Today beside the desk's Today sticky:
// "why does the 2 list disagree"). Their day: today's three set (a plain task first, a task with a subtask, another),
// a subtask under its task, and mixed priorities (an urgent one and a high one that are not in the three). They open
// Tasks › Today, then the Journal's day, press its “Stick on the desktop”, and read the sticky.
// The names stand in one order in all three: the three first, numbered, the subtask right under its task (never a
// loose row), priority never pulling a task ahead of Today's own order. Each surface keeps its own cut, and says so on
// screen: the Journal shows five and "N more in Today", the sticky counts late ones on its own line.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/today-one-order.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 1100 })
const { h, v, go, electron, close } = s
h.setDefaultTimeout(8000)

/** Ids of the open rows in the order they stand, read off the window's rows (one ticked today keeps its place, struck: left out). */
const ids = (page, rows) => page.evaluate((rows) => [...document.querySelectorAll(rows)].filter((one) => !one.querySelector('[data-task-tick][aria-checked="true"]'))
  .map((one) => one.getAttribute('data-sticky-row') ?? one.getAttribute('data-id')), rows)
/** `list`, cut to the ids `seen` also holds: the order two places share. */
const shared = (list, seen) => list.filter((id) => seen.includes(id))

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const name = new Map()
  const add = async (title, patch = {}) => {
    const one = await v('task:add', title, undefined, true)
    if (Object.keys(patch).length) await v('task:save', one.id, patch)
    name.set(one.id, title)
    return one
  }
  // The owner's own kind of day, by name.
  const banner = await add('record banner for the site')
  const catalog = await add('categories x catalog solution', { priority: 3 })
  const extract = await add('extract feature requests from calls', { stepOf: catalog.id, priority: 1 })
  const matus = await add('download matus onedrive files')
  const riaan = await add('send riaan the invoice', { priority: 1 })
  const llm = await add('update llm models', { priority: 2 })
  const marinate = await add('marinate the chicken')
  const said = (list) => list.map((id) => name.get(id) ?? id.slice(0, 6)).join(' | ')
  // Today's three as they set them (the slots dragged into on Tasks, kept for the day as day-list saves them).
  await h.evaluate((three) => {
    const day = new Date()
    const key = `three:${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    localStorage.setItem(key, JSON.stringify(three))
  }, [banner.id, catalog.id, matus.id])

  // 1 Tasks › Today.
  await h.locator('aside [data-side-row]', { hasText: /^Tasks/ }).first().click(); await h.waitForTimeout(1200)
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(1200)
  const tasks = await ids(h, '[data-task-row][data-id]')
  check('Tasks › Today: the three first, the subtask right under its task', JSON.stringify(tasks.slice(0, 4)) === JSON.stringify([banner.id, catalog.id, extract.id, matus.id]), said(tasks.slice(0, 8)))
  check('Tasks › Today: the urgent and high ones after the three, in your order', tasks.indexOf(riaan.id) > tasks.indexOf(matus.id) && tasks.indexOf(llm.id) > tasks.indexOf(riaan.id), said(tasks))

  // 2 The Journal's day.
  await go('day'); await h.waitForTimeout(1500)
  const journal = await ids(h, '[data-task-row][data-id]')
  check('the Journal day: the three first, the subtask right under its task', JSON.stringify(journal.slice(0, 4)) === JSON.stringify([banner.id, catalog.id, extract.id, matus.id]), said(journal))
  check('the Journal day: the same names in the same order as Tasks › Today', JSON.stringify(journal) === JSON.stringify(shared(tasks, journal)), `${said(journal)}  vs  ${said(shared(tasks, journal))}`)
  const nested = await h.evaluate((id) => document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"]`)?.getAttribute('data-twig-of'), extract.id)
  check('the Journal day: the subtask hangs under its task on the tree line', nested === catalog.id, String(nested))
  const marks = await h.evaluate(() => [...document.querySelectorAll('[data-task-row] [data-three]')].map((one) => one.closest('[data-task-row]').dataset.id))
  check('the Journal day numbers the same three', JSON.stringify(marks) === JSON.stringify([banner.id, catalog.id, matus.id]), said(marks))

  // 3 Its “Stick on the desktop”, and the sticky.
  await h.getByRole('button', { name: 'Stick on the desktop' }).first().click()
  let sticky = null
  for (let i = 0; i < 40 && !(sticky = electron.windows().find((w) => w.url().includes('type=today'))); i++) await h.waitForTimeout(200)
  check('a Today sticky opens', !!sticky)
  if (sticky) {
    await sticky.waitForLoadState('domcontentloaded'); await sticky.waitForTimeout(1500)
    const desk = await ids(sticky, '[data-sticky-row]')
    check('the sticky: the three first, the subtask right under its task', JSON.stringify(desk.slice(0, 4)) === JSON.stringify([banner.id, catalog.id, extract.id, matus.id]), said(desk.slice(0, 8)))
    check('the sticky: the same order as Tasks › Today (late ones counted on their own line, not mixed in)', JSON.stringify(desk) === JSON.stringify(shared(tasks, desk)) && [riaan, llm, marinate].every((one) => desk.includes(one.id)), `${said(desk)}  vs  ${said(shared(tasks, desk))}`)
    const tree = await sticky.evaluate((id) => ({ of: document.querySelector(`[data-sticky-row="${CSS.escape(id)}"]`)?.getAttribute('data-twig-of'), lines: document.querySelectorAll('[data-branch-lines] path').length }), extract.id)
    check('the sticky draws the subtask under its task with a tree line', tree.of === catalog.id && tree.lines > 0, JSON.stringify(tree))
    const three = await sticky.evaluate(() => [...document.querySelectorAll('[data-sticky-row] [data-three]')].map((one) => [one.closest('[data-sticky-row]').getAttribute('data-sticky-row'), one.getAttribute('data-three')]))
    check('the sticky numbers the same three, 1 2 3', JSON.stringify(three) === JSON.stringify([[banner.id, '1'], [catalog.id, '2'], [matus.id, '3']]), JSON.stringify(three))
    // Its fold: shut, the subtask goes and its task stays; open again, it is back under its task.
    await sticky.locator(`[data-kids-fold="${catalog.id}"]`).click(); await sticky.waitForTimeout(500)
    const shut = await ids(sticky, '[data-sticky-row]')
    await sticky.locator(`[data-kids-fold="${catalog.id}"]`).click(); await sticky.waitForTimeout(500)
    const opened = await ids(sticky, '[data-sticky-row]')
    check('the sticky\'s fold shuts the subtask away and opens it back under its task', !shut.includes(extract.id) && shut.includes(catalog.id) && opened.indexOf(extract.id) === opened.indexOf(catalog.id) + 1, `${said(shut)}  /  ${said(opened)}`)
  }
} catch (error) { check('ran', false, error.stack) } finally { await close() }
done()
