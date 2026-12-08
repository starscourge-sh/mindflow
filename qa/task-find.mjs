// An everyday user looks for a subtask they jotted under a task ("Prep for interview ~30min"): Find in Today shows its
// task unfolded with it, its "~30min" read as its length; a search with no match says "Nothing matches", never the
// empty day's picture (the owner, 9 Dec: "its gone now... where?").
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 860 })
const { h, v, go } = c
const shots = process.env.QA_SHOTS
try {
  await v('settings:set', { sounds: false })
  const today = new Date().toDateString()
  const parent = (await v('tasks')).find((t) => t.status === 'open' && !t.stepOf && t.dueAt && new Date(t.dueAt).toDateString() === today)
  const kidId = await v('task:light', parent.id, 'Prep for interview ~30min')
  const kid = (await v('tasks')).find((t) => t.id === kidId)
  check('"~30min" is its length, not its name', kid?.title === 'Prep for interview' && kid?.estimate === 30, JSON.stringify({ title: kid?.title, estimate: kid?.estimate }))
  await go('today'); await h.waitForTimeout(1500)
  const kidRow = h.locator('[data-task-row]', { hasText: 'Prep for interview' })
  check('folded at first: the subtask is out of sight', (await kidRow.count()) === 0)
  const find = h.getByPlaceholder(/^Find in /)
  await find.click(); await h.keyboard.type('prep', { delay: 40 }); await h.waitForTimeout(800)
  check('found by its words, its task unfolded around it', (await kidRow.count()) === 1 && (await h.locator('[data-task-row]', { hasText: parent.title.split(' ')[0] }).count()) >= 1)
  if (shots) await h.screenshot({ path: `${shots}/find-prep.png` })
  await find.fill(''); await h.keyboard.type('zzqxv', { delay: 30 }); await h.waitForTimeout(800)
  const page = await h.evaluate(() => document.body.innerText)
  check('no match says so', page.includes('Nothing matches') && !page.includes('Nothing due today'))
  if (shots) await h.screenshot({ path: `${shots}/find-none.png` })
} catch (error) { check('ran to the end', false, String(error).slice(0, 400)) } finally { await c.close(); done() }
