// A power user on keys empties their head (item 172, the owner, 28 Nov: "Speak a messy list and it becomes tasks with due
// dates"): ⌘K, “Brain dump to tasks”, the messy run of words typed as if said (the talk key types into the same box),
// ⌘↵ splits it into one task a thing with the day each says, one left out, ⌘↵ makes the rest in one go, and one Undo
// takes every one back. Reminders is never asked under test (no task is linked, so its switch starts off).
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [SHOTS=<dir>] node qa/brain-dump.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860 })
const { h, v } = c
h.setDefaultTimeout(10000)
const wait = (ms) => h.waitForTimeout(ms)
const shots = process.env.SHOTS
const titles = async () => (await v('tasks')).filter((one) => one.status === 'open').map((one) => one.title)
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const before = await titles()
  await h.keyboard.press('Meta+k'); await wait(400)
  await h.keyboard.type('Brain dump'); await wait(400)
  await h.keyboard.press('Enter'); await wait(500)
  const field = h.locator('[data-brain-dump-words]')
  check('⌘K “Brain dump to tasks” opens a box with the caret in it', await field.evaluate((el) => el === document.activeElement).catch(() => false))
  await h.keyboard.type('um so I need to call the plumber friday, pay rent by the 1st and then book the dentist. also buy oat milk')
  if (shots) await h.screenshot({ path: `${shots}/dump-words.png` })
  await h.keyboard.press('Meta+Enter'); await wait(500)
  const rows = h.locator('[data-sort-out] [data-sort-row]')
  const said = await rows.evaluateAll((all) => all.map((one) => ({ words: one.querySelector('input')?.value, when: one.querySelector('[data-dump-when]')?.getAttribute('data-dump-when') })))
  check('split into four tasks, fillers gone', said.length === 4 && said[0].words === 'Call the plumber friday' && said[3].words === 'Buy oat milk', JSON.stringify(said))
  check('each says its day: Friday for the plumber, the 1st for the rent, none for the milk', /^Fri /.test(said[0]?.when ?? '') && /due by|^\w{3} 1 /.test(said[1]?.when ?? '') && said[3]?.when === '', JSON.stringify(said))
  if (shots) await h.screenshot({ path: `${shots}/dump-sheet.png` })
  // The milk is not today's job: left out with its ×, the count says three.
  await rows.nth(3).locator('[data-leave]').click(); await wait(200)
  const make = await h.locator('[data-sort-out] button', { hasText: /^Make/ }).innerText()
  check('one left out: “Make 3 tasks”', /Make 3 tasks/.test(make), make)
  await h.keyboard.press('Meta+Enter'); await wait(1200)
  const after = await titles()
  const made = after.filter((one) => !before.includes(one))
  check('three tasks made in one go, the milk not among them', made.length === 3 && !made.some((one) => /milk/i.test(one)), JSON.stringify(made))
  // The app's one notice (ui.tsx toast, data-toast), with its Undo.
  const toast = h.locator('[data-toast]').filter({ hasText: 'Made' }).first()
  check('one notice says so: “Made: 3 tasks”', /Made: 3 tasks/.test(await toast.innerText().catch(() => '')))
  await toast.locator('button', { hasText: 'Undo' }).first().click(); await wait(1200)
  const undone = (await titles()).filter((one) => !before.includes(one))
  check('one Undo takes all three back', undone.length === 0, JSON.stringify(undone))
} catch (error) { check('ran', false, error.stack) } finally { await c.close() }
done()
