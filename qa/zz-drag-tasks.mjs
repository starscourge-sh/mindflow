// Look script for the task-list drag fixes (items 287, 266, 223; 30 Nov). An everyday user reorders Today's tasks with
// subtasks under one of them, with the real pointer: (1) a drop between two subtasks changes no other task's parent;
// (2) the place after a task's last subtask is reached from below, the pointer's side of the tree line deciding;
// (4) a refused spot opens no room and draws no line; (6) a task carried with its subtasks takes them along.
// Logs what it saw; FILM=<dir> keeps a frame every 50 ms of each carry.
//   qa/run-one.sh out-gate zz-drag-tasks [FILM=/tmp/frames]
import { mkdirSync } from 'fs'
import { CALM_HOUR, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const FILM = process.env.FILM ?? ''
if (FILM) mkdirSync(FILM, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1600, height: 900, at: CALM_HOUR })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const tasks = () => v('tasks')
const parentOf = async () => Object.fromEntries((await tasks()).filter((one) => one.status === 'open').map((one) => [one.id, one.stepOf ?? null]))
const order = () => h.evaluate(() => [...document.querySelectorAll('[data-task-row]')].map((one) => one.getAttribute('data-id')))
const said = () => h.evaluate(() => document.querySelector('[data-drag-label]')?.textContent ?? '')
const room = () => h.evaluate(() => ({ rooms: document.querySelectorAll('[data-drop-room]').length, faded: [...document.querySelectorAll('[data-sortable-id]')].filter((one) => one.querySelector(':scope > div:last-child')?.style.opacity === '0.3').map((one) => one.dataset.sortableId) }))
const box = (id) => h.evaluate((id) => { const r = document.querySelector(`[data-sortable-id="${id}"]`)?.getBoundingClientRect(); return r && { x: r.left, y: r.top, w: r.width, h: r.height } }, id)
const add = async (title) => (await v('task:add', `${title} today`)).id
let film = 0
/** Picks `id` up and carries it to `at` (a fraction down `target`'s row) and `dx` right of the rows' left edge, in steps. */
const carry = async (id, target, { at = 0.5, dx = 200, name = 'carry' } = {}) => {
  const [a, b] = [await box(id), await box(target)]
  const from = { x: a.x + 220, y: a.y + a.h / 2 }
  const to = { x: b.x + dx, y: b.y + b.h * at }
  await h.mouse.move(from.x, from.y); await h.mouse.down()
  for (let i = 1; i <= 14; i++) {
    await h.mouse.move(from.x + ((to.x - from.x) * i) / 14, from.y + ((to.y - from.y) * i) / 14); await wait(50)
    if (FILM) await h.screenshot({ path: `${FILM}/${name}-${String(film++).padStart(3, '0')}.png` })
  }
  for (let i = 0; i < 6; i++) { await h.mouse.move(to.x + (i % 2), to.y); await wait(50) }
}
const letGo = async () => { await h.mouse.up(); await wait(1200) }
const fresh = async () => {
  for (const old of await tasks()) if (old.status === 'open') await v('task:save', old.id, { status: 'dropped' })
  const t = { top: await add('Water the plants'), p: await add('Plan the garden'), k1: await add('Seller-category differentiation'), k2: await add('Add whisper option'), b: await add('Buy soil'), d: await add('Lets design first') }
  for (const k of [t.k1, t.k2]) await v('task:save', k, { stepOf: t.p })
  // Your own order with no grouping: no today's three (its rows are slots, never a place to land beside) and no parts.
  await h.evaluate(() => localStorage.setItem('view:tasks:today', JSON.stringify({ sort: 'manual', group: 'none', filter: {}, density: 'list' })))
  await h.reload(); await wait(1500); await c.go('today'); await wait(1200)
  return t
}

// (1) Between two subtasks: the carried one joins them; nobody else's parent moves.
{
  const t = await fresh()
  console.log('order before:', (await order()).join(' '))
  const was = await parentOf()
  await carry(t.top, t.k1, { at: 0.85, dx: 80, name: 'between-kids' })
  console.log('1 card:', await said())
  await letGo()
  const now = await parentOf()
  const others = Object.keys(was).filter((id) => id !== t.top && was[id] !== now[id])
  check('1: let go between two subtasks, it is a subtask of their task', now[t.top] === t.p, JSON.stringify(now))
  check('1: no other task changed its parent', !others.length, others.join())
  console.log('order after:', (await order()).join(' '))
}

// (2) After the last subtask, from below: right of the tree line stays a subtask, left of it a task of its own.
{
  const t = await fresh()
  await carry(t.d, t.b, { at: 0.12, dx: 60, name: 'last-in' })
  const inWords = await said()
  console.log('2 right of the line, card:', inWords)
  await letGo()
  const kids = (await tasks()).filter((one) => one.status === 'open' && one.stepOf === t.p).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((one) => one.id)
  check('2: right of the tree line, the card says whose subtask', /Make it a subtask of/.test(inWords), inWords)
  check('2: let go there, it is the last subtask', kids.at(-1) === t.d, JSON.stringify(kids))
  const t2 = await fresh()
  await carry(t2.d, t2.b, { at: 0.12, dx: 12, name: 'last-out' })
  const outWords = await said()
  console.log('2 left of the line, card:', outWords, JSON.stringify(await h.evaluate(() => ({ split: !!document.querySelector('[data-split-zone]'), cards: [...document.querySelectorAll('[data-carried-card], [data-split-card]')].map((c) => c.textContent.slice(0, 60)), line: !!document.querySelector('[data-drop-line]'), dragging: document.documentElement.dataset.dragging ?? null }))), JSON.stringify(await box(t2.b)))
  await letGo()
  check('2: left of the tree line, "Move here" and a task of its own', outWords.startsWith('Move here') && !(await parentOf())[t2.d], outWords)
}

// (4) A task with subtasks carried between another task's subtasks: refused, no room, no line.
{
  const t = await fresh()
  // "Water the plants" takes two subtasks of its own; "Plan the garden" (with its two) is carried between them.
  await v('task:save', t.b, { stepOf: t.top }); await v('task:save', t.d, { stepOf: t.top }); await wait(1000)
  console.log('4 order:', (await order()).join(' '))
  await carry(t.p, t.b, { at: 0.9, dx: 80, name: 'refused' })
  const words = await said()
  const seen = await room()
  console.log('4 card:', words, JSON.stringify(seen))
  check('4: the card refuses', /stays at the top|Only a subtask/.test(words), words)
  check('4: no room opens and no line is drawn', seen.rooms === 0 && !(await h.evaluate(() => document.querySelector('[data-drop-line], .mf-drop-line'))), JSON.stringify(seen))
  await h.keyboard.press('Escape'); await h.mouse.up(); await wait(600)
}

// (6) A task with subtasks carried below another: its subtasks go with it and land under it.
{
  const t = await fresh()
  await carry(t.p, t.b, { at: 0.9, dx: 200, name: 'with-kids' })
  const words = await said()
  const seen = await room()
  console.log('6 card:', words, JSON.stringify(seen))
  check('6: the card says its subtasks come too', /with 2 subtasks/.test(words), words)
  await letGo()
  const rows = await order()
  const at = rows.indexOf(t.p)
  check('6: let go, it stands after "Buy soil" with both subtasks right under it', at > rows.indexOf(t.b) && rows[at + 1] === t.k1 && rows[at + 2] === t.k2, rows.join(' '))
  const now = await parentOf()
  check('6: its subtasks are still its own', now[t.k1] === t.p && now[t.k2] === t.p, JSON.stringify(now))
}

// (7) A task in Maybe carried up onto another's middle: brought back and made its subtask in one move.
{
  const t = await fresh()
  await v('task:hold', t.d, new Date().toISOString()); await h.reload(); await wait(1500); await c.go('today'); await wait(1200)
  if (!(await box(t.d))) console.log('7: the Maybe task is not drawn on Today here; run it on its project page instead')
  else {
    await carry(t.d, t.top, { at: 0.5, dx: 200, name: 'maybe-nest' })
    const words = await said()
    console.log('7 card:', words)
    await letGo()
    const one = (await tasks()).find((x) => x.id === t.d)
    check('7: the card offers the nest', /Make it a subtask of/.test(words), words)
    check('7: let go, out of Maybe and a subtask of it', one?.stepOf === t.top && !one?.heldAt, JSON.stringify({ stepOf: one?.stepOf, heldAt: one?.heldAt }))
  }
}

await done()
