// A task over several days, with open subtasks, moved as one (the owner, 7 and 8 Dec: "how does clicking 'reschedule'
// affect multi day tasks, i suspect a bug"; "do we need clean way of understanding what to do when a parent task is
// moved but subtasks have a different date?"). An everyday user right-clicks the task on Tasks › Today and picks
// "Tomorrow" under When: it keeps its length (its last day moves as far as its first), the subtasks dated inside its days go
// with it, one set on purpose for a later week stays, the notice says "with 2 subtasks", and ONE Undo puts the task,
// its last day and every subtask back.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/task-move-whole.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 900 })
const { h, v, close } = s
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)

/** A local day, `days` from today, as "YYYY-MM-DD", and as an ISO time at 9:00. */
const day = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return d }
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const at9 = (days) => { const d = day(days); d.setHours(9, 0, 0, 0); return d.toISOString() }
/** The task, or a subtask, as the store holds it now: its first day and last day as local days. */
const read = async (id) => { const one = (await v('tasks')).find((t) => t.id === id); return one && { first: one.dueAt ? ymd(new Date(one.dueAt)) : null, last: one.spanEnd ?? null } }

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // Day 2 of 4: it began yesterday and ends in two days. Its subtasks: one for yesterday, one for today, and one for a
  // week on that the owner set later on purpose.
  const parent = await v('task:add', 'Plan the Lisbon trip')
  await v('task:save', parent.id, { due: at9(-1), spanEnd: ymd(day(2)), allDay: 0 })
  const kids = []
  for (const [name, when] of [['Book the flights', -1], ['Find a flat', 0], ['Pack for the week', 9]]) {
    const kid = await v('task:add', name)
    await v('task:save', kid.id, { stepOf: parent.id, due: at9(when), allDay: 0 })
    kids.push(kid.id)
  }
  const before = { parent: await read(parent.id), kids: await Promise.all(kids.map(read)) }
  check('set up: a task over four days with three subtasks', before.parent?.first === ymd(day(-1)) && before.parent?.last === ymd(day(2)) && before.kids.every((one) => one?.first), JSON.stringify(before))

  await h.locator('aside [data-side-row]', { hasText: /^Tasks/ }).first().click(); await wait(1500)
  await h.getByRole('tab', { name: 'Today' }).first().click(); await wait(900)
  const row = h.locator(`[data-task-row][data-id="${parent.id}"]`).first()
  check('a task still running shows on Today', (await row.count()) === 1)

  // The first-timer's route: right-click, "Tomorrow" under When.
  await row.scrollIntoViewIfNeeded(); await wait(400)
  await row.click({ button: 'right', position: { x: 160, y: 14 } }); await wait(500)
  await h.locator('[data-radix-popper-content-wrapper]').getByText('Tomorrow', { exact: true }).first().click(); await wait(1200)
  const toast = () => h.evaluate(() => [...document.querySelectorAll('[role=status][aria-live]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '))
  const said = await toast()
  const after = { parent: await read(parent.id), kids: await Promise.all(kids.map(read)) }
  // Moved from yesterday to tomorrow: two days on, both ends together.
  check('the task keeps its length: first day and last day both moved two days', after.parent?.first === ymd(day(1)) && after.parent?.last === ymd(day(4)), JSON.stringify(after.parent))
  check('the subtasks dated inside its days went with it, none before its new first day', after.kids[0]?.first === ymd(day(1)) && after.kids[1]?.first === ymd(day(2)), JSON.stringify(after.kids))
  check('the one set for a week on stays where the owner put it', after.kids[2]?.first === before.kids[2]?.first, JSON.stringify([before.kids[2], after.kids[2]]))
  check('the notice says it once, with the subtasks, and offers Undo', /Moved to .*with 2 subtasks/.test(said) && /Undo/.test(said), said)

  // ONE Undo (the notice's button): the task, its last day and its subtasks, exactly as they were.
  await h.getByRole('button', { name: 'Undo' }).first().click(); await wait(1000)
  const back = { parent: await read(parent.id), kids: await Promise.all(kids.map(read)) }
  check('Undo puts the task, its last day and every subtask back', JSON.stringify(back) === JSON.stringify(before), JSON.stringify({ before, back }))
} catch (error) { check('ran', false, error.stack) } finally { await close() }
done()
