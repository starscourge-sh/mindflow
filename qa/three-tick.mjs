// An everyday user (the owner, 3 Dec): ticks one of today's three. It stays in its slot, filled and struck, until the
// day turns; the slot never empties behind their back.
import { sandbox } from './sandbox-lib.mjs'
const s = await sandbox({ width: 1300, height: 900 })
const { h, v, close } = s
const results = []
const check = (name, ok, said = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  (${said})`}`) }
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const made = []
  for (const title of ['write the brief', 'call the printer', 'book the hall']) made.push(await v('task:add', title, undefined, true))
  await h.evaluate((ids) => localStorage.setItem(`three:${new Date().toLocaleDateString('en-CA')}`, JSON.stringify(ids)), made.map((one) => one.id))
  await h.locator('aside [data-side-row]', { hasText: /^Tasks/ }).first().click(); await h.waitForTimeout(1200)
  await h.getByRole('tab', { name: 'Upcoming' }).first().click(); await h.waitForTimeout(600)
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(1200)
  const slots = () => h.evaluate(() => [...document.querySelectorAll('[data-row-drop^="three:"]')].map((one) => one.getAttribute('data-id') ?? 'empty'))
  const before = await slots()
  check('set up: the three are the three tasks', made.every((one) => before.includes(one.id)), before.join())
  await h.locator(`[data-task-row][data-id="${made[2].id}"] [data-task-tick]`).first().click()
  await h.waitForTimeout(3000)
  const after = await slots()
  const done = (await v('tasks')).find((one) => one.id === made[2].id)
  check('ticked, it is done in the book', done?.status === 'done', done?.status)
  check('...and still stands in its slot of the three', after.includes(made[2].id), after.join())
  const struck = await h.evaluate((id) => { const t = document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"] [data-title]`); return t ? `${getComputedStyle(t).textDecorationLine} ${t.className}` : "gone" }, made[2].id)
  check('...struck through', /line-through|mf-strike/.test(struck), struck)
} catch (error) { check('ran', false, String(error).slice(0, 300)) }
finally { console.log(`${results.filter(Boolean).length}/${results.length} passed`); await close(); process.exit(results.every(Boolean) ? 0 : 1) }
