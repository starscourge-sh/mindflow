// A power user on Tasks' Today (the owner, 3 Dec: "dragging an item that has sub items is very cluncky looking and
// un-appealing ... collapsing them before a drag"): ⌥-clicks a task's subtask count to fold every task's subtasks at
// once, ⌥-clicks again to unfold them all, then carries a task with 7 subtasks two rows down.
// While it is carried its subtasks never show apart from it (folded into it, never hanging dimmed under another task),
// the card is its row folded ("0/7"), the room is one row tall and there is only ever one band; let go, it lands with
// its 7 subtasks under it, gliding open. Esc puts it all back. Each glide is sampled every 50 ms in the page: no row
// covers most of its way in one step.
// Then (5, 6) an everyday user makes a Today task a subtask of one of today's three by a drag onto its right part, and
// another by “Make it a subtask of…” in its menu.
// QA_SHOTS=dir keeps a frame about every 50 ms through the folds and the carries (fold-*.png, carry-*.png, three-*.png).
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/subtask-carry.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 1200 })
const { h, v, close } = s
h.setDefaultTimeout(8000)
const shots = process.env.QA_SHOTS
let frame = 0
const shot = async (name) => { if (shots) await h.screenshot({ path: `${shots}/${name}-${String(frame++).padStart(3, '0')}.png` }); else await h.waitForTimeout(50) }

// In the page, every 50 ms (at most 120 samples, then it stops by itself): where the rows stand and what the carry draws.
const sample = (ids) => h.evaluate((ids) => {
  clearInterval(window.__sampler)
  window.__samples = []
  const place = (row) => (row.parentElement?.hasAttribute('data-index') ? row.parentElement : row)
  const rowOf = (id) => document.querySelector(`[data-sortable-id="${CSS.escape(id)}"]`)
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.height > 2 && Number(getComputedStyle(el).opacity) > 0.05 }
  const read = () => {
    const kids = [...document.querySelectorAll(`[data-subtask-of="${CSS.escape(ids.parent)}"]`)].map((one) => one.closest('[data-sortable-id]') ?? one)
    const card = document.querySelector('.mf-drag-picture [data-carried-card]')
    const top = (id) => { const r = rowOf(id); return r ? Math.round(r.getBoundingClientRect().top) : null }
    return {
      t: Math.round(performance.now()),
      dragging: document.documentElement.hasAttribute('data-dragging'),
      kids: kids.length,
      kidsSeen: kids.filter((one) => seen(place(one))).length,
      rooms: [...document.querySelectorAll('[data-drop-room]')].filter((one) => one.getBoundingClientRect().height > 2).map((one) => Math.round(one.getBoundingClientRect().height)),
      own: [...document.querySelectorAll('[data-own-room]')].filter((one) => one.getBoundingClientRect().height > 2).length,
      cards: document.querySelectorAll('.mf-drag-picture [data-carried-card]').length,
      words: card?.querySelector('[data-drag-label]')?.textContent ?? '',
      marks: card?.querySelector('[data-card-marks]')?.textContent ?? '',
      a: top(ids.a), b: top(ids.b), next: ids.next ? top(ids.next) : null, p: top(ids.parent),
      // The scroller's place and height: a list near its foot is pulled down by the browser as it gets shorter.
      s: (() => { let sc = rowOf(ids.a)?.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; return sc ? [Math.round(sc.scrollTop), sc.scrollHeight] : null })()
    }
  }
  window.__sampler = setInterval(() => (window.__samples.push(read()), window.__samples.length >= 120 && clearInterval(window.__sampler)), 50)
}, ids)
const samples = () => h.evaluate(() => (clearInterval(window.__sampler), window.__samples))
// The task whose count was ⌥-clicked stays under the pointer: in no 50 ms frame is its top more than 1px from where it
// stood (the rows above it folding are made up for by the scroll, lib/row-folds.ts keepOnScreen).
const stays = (list) => {
  const at = list.filter((one) => one.p !== null)
  const far = at.length ? Math.max(...at.map((one) => Math.abs(one.p - at[0].p))) : Infinity
  return { ok: far <= 1, far, tops: at.slice(0, 12).map((one) => one.p) }
}
// A glide, not a jump: of the whole way a row went, no one step between samples at most 80 ms apart covers more than
// three quarters. Samples further apart (the page's thread held up, as at load 22) prove nothing either way: counted
// and said (`gaps`), so a run on a loaded Mac is read for what it is and run again.
const glided = (list, key) => {
  const at = list.filter((one) => one[key] !== null)
  const way = at.length ? Math.abs(at.at(-1)[key] - at[0][key]) : 0
  const steps = at.slice(1).map((one, n) => ({ dy: Math.abs(one[key] - at[n][key]), dt: one.t - at[n].t }))
  const step = Math.max(0, ...steps.filter((one) => one.dt <= 80).map((one) => one.dy))
  const gaps = steps.filter((one) => one.dt > 80 && one.dy > 8).map((one) => `${one.dy}px in ${one.dt}ms`)
  return { ok: way < 24 || step <= way * 0.75, way, step, gaps }
}
const order = () => h.evaluate(() => [...document.querySelectorAll('[data-task-row]')].map((one) => ({ id: one.dataset.id, of: one.dataset.subtaskOf ?? null, tall: Math.round((one.closest('[data-index]') ?? one).getBoundingClientRect().height) })))
const kidsUnder = (list, parent) => {
  const at = list.findIndex((one) => one.id === parent)
  return at >= 0 && list.slice(at + 1, at + 8).every((one) => one.of === parent && one.tall > 20) && list[at + 8]?.of !== parent
}
const rect = (id) => h.evaluate((id) => {
  const row = document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"]`)
  const r = row.getBoundingClientRect()
  const words = row.querySelector('[data-title]')?.getBoundingClientRect() ?? r
  return { top: r.top, bottom: r.bottom, height: r.height, x: Math.round(words.left + 30), y: Math.round(words.top + words.height / 2) }
}, id)

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  // The task with seven subtasks, then two plain tasks for today: tasks added this way go to the end of Today, so it
  // reads the task, its subtasks, then "update llm models", then "book the venue" (checked below).
  const parent = await v('task:add', 'solo founder playbook prep', undefined, true)
  for (let n = 1; n <= 7; n++) {
    const kid = await v('task:add', `playbook part ${n}`, undefined, true)
    await v('task:save', kid.id, { stepOf: parent.id })
  }
  const a = await v('task:add', 'update llm models', undefined, true)
  const b = await v('task:add', 'book the venue', undefined, true)
  await h.locator('aside [data-side-row]', { hasText: /^Tasks/ }).first().click(); await h.waitForTimeout(1200)
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(1200)
  // The task a third of the way down the window, its two rows under it in view, as a person sees it.
  await h.evaluate((id) => {
    const row = document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"]`)
    let sc = row?.parentElement
    while (sc && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement
    if (row && sc) sc.scrollTop += row.getBoundingClientRect().top - (sc.getBoundingClientRect().top + 260)
  }, parent.id)
  await h.waitForTimeout(600)
  // Subtasks start folded (5efaf1b63): a person presses the task's count once to see them, and the probe does too.
  if ((await h.locator(`[data-kids-fold="${parent.id}"]`).getAttribute('aria-expanded')) !== 'true') { await h.locator(`[data-kids-fold="${parent.id}"]`).click(); await h.waitForTimeout(900) }
  const start = await order()
  check('set up: the task stands with its 7 subtasks open under it, then "update llm models"', kidsUnder(start, parent.id) && start[start.findIndex((one) => one.id === parent.id) + 8]?.id === a.id, JSON.stringify(start.slice(0, 14)))

  // 1 ⌥-click on its count folds every task's subtasks at once, gliding shut.
  await sample({ parent: parent.id, a: a.id, b: b.id })
  await h.locator(`[data-kids-fold="${parent.id}"]`).click({ modifiers: ['Alt'] })
  for (let n = 0; n < 8; n++) await shot('fold')
  let list = await samples()
  const shut = await h.evaluate(() => ({ open: [...document.querySelectorAll('[data-kids-fold]')].filter((one) => one.getAttribute('aria-expanded') === 'true').length, subtasks: document.querySelectorAll('[data-subtask-of]').length }))
  check('⌥-click folds every task\'s subtasks: none open, none drawn', shut.open === 0 && shut.subtasks === 0, JSON.stringify(shut))
  check('folding, the clicked task stays put (its top within 1px in every 50 ms frame)', stays(list).ok, JSON.stringify(stays(list)))
  check('folding, the rows under them glide up (no 50 ms step covers most of the way)', glided(list, 'a').ok, `${JSON.stringify(glided(list, 'a'))} ${list.slice(0, 12).map((one) => `${one.t - list[0].t}:${one.a}/${one.kidsSeen}/${one.s}`).join(' ')}`)

  // 2 ⌥-click again unfolds them all, gliding open.
  await sample({ parent: parent.id, a: a.id, b: b.id })
  await h.locator(`[data-kids-fold="${parent.id}"]`).click({ modifiers: ['Alt'] })
  for (let n = 0; n < 8; n++) await shot('unfold')
  list = await samples()
  const opened = await order()
  check('⌥-click again unfolds them all: its 7 subtasks back under it', kidsUnder(opened, parent.id) && (await h.evaluate(() => [...document.querySelectorAll('[data-kids-fold]')].every((one) => one.getAttribute('aria-expanded') === 'true'))), JSON.stringify(opened.slice(0, 12)))
  check('unfolding, the rows under them glide down', glided(list, 'a').ok, JSON.stringify(glided(list, 'a')))
  check('unfolding, the clicked task stays put (its top within 1px in every 50 ms frame)', stays(list).ok, JSON.stringify(stays(list)))

  // 3 Carried two rows down: its subtasks fold into it, the card is its folded row, the room one row tall.
  const lone = (await rect(a.id)).height
  const from = await rect(parent.id)
  // The row after "book the venue", whose top shows where the list under the carry goes.
  const after = opened[opened.findIndex((one) => one.id === b.id) + 1]?.id ?? null
  await sample({ parent: parent.id, a: a.id, b: b.id, next: after })
  await h.mouse.move(from.x, from.y); await h.mouse.down()
  for (const dy of [3, 6, 9]) (await h.mouse.move(from.x, from.y + dy), await shot('carry'))
  // The fold has glided shut: "book the venue" stands where it is now, and the hand goes to its lower half.
  for (let n = 0; n < 5; n++) await shot('carry')
  const to = await rect(b.id)
  const end = to.top + to.height * 0.75
  for (let n = 1; n <= 12; n++) (await h.mouse.move(from.x, from.y + 9 + ((end - from.y - 9) * n) / 12), await shot('carry'))
  // Rested, the room opens.
  for (let n = 0; n < 8; n++) await shot('carry')
  const held = await samples()
  await sample({ parent: parent.id, a: a.id, b: b.id, next: after })
  await h.mouse.up()
  for (let n = 0; n < 10; n++) await shot('carry')
  const landed = await samples()
  // Past the fold's 240 ms (lib/row-folds.ts), eased in and out: six 50 ms frames.
  const carrying = held.filter((one) => one.dragging).slice(6)
  const rested = carrying.at(-1) ?? {}
  check('carried, its subtasks never show apart from it (every 50 ms, once the fold has glided shut)', carrying.length > 5 && carrying.every((one) => one.kidsSeen === 0), JSON.stringify(carrying.map((one) => one.kidsSeen)))
  check('one card in the hand, never two bands: one room or its own place at a time', held.filter((one) => one.dragging).every((one) => one.cards === 1 && one.rooms.length + one.own <= 1), JSON.stringify(held.filter((one) => one.dragging).map((one) => [one.cards, one.rooms, one.own])))
  const room = rested.rooms?.[0] ?? 0
  check('the room is one row tall, as any drop\'s', room > 0 && room <= Math.max(from.height, lone) + 4, JSON.stringify({ room, row: Math.round(from.height), lone: Math.round(lone) }))
  check('the card is its row folded, its count on it, and says what letting go does', /0\/7/.test(rested.marks ?? '') && /Move here with 7 subtasks/.test(rested.words ?? ''), JSON.stringify({ marks: rested.marks, words: rested.words }))
  check('lifting, the rows under its subtasks glide up', glided(held.filter((one) => one.dragging).slice(0, 8), 'b').ok, JSON.stringify(glided(held.filter((one) => one.dragging).slice(0, 8), 'b')))
  await h.waitForTimeout(600)
  const moved = await order()
  const top = moved.filter((one) => !one.of).map((one) => one.id)
  check('let go two rows down: it lands after "book the venue", its 7 subtasks open under it', top.indexOf(parent.id) === top.indexOf(b.id) + 1 && top.indexOf(a.id) < top.indexOf(b.id) && kidsUnder(moved, parent.id), JSON.stringify(moved.slice(0, 14)))
  const saved = (await v('tasks')).filter((one) => one.stepOf === parent.id && one.status === 'open').length
  check('its subtasks are still its own, all 7', saved === 7, String(saved))
  check('landing, its subtasks glide open (the row after them never jumps)', glided(landed, 'next').ok, JSON.stringify(glided(landed, 'next')))

  // 4 Esc mid-carry puts everything back: the task where it was, its subtasks open under it.
  const again = await rect(parent.id)
  await h.mouse.move(again.x, again.y); await h.mouse.down()
  await h.mouse.move(again.x, again.y + 8, { steps: 3 }); await h.mouse.move(again.x, again.y - 90, { steps: 8 }); await h.waitForTimeout(400)
  await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
  const back = await order()
  check('Esc puts it back where it was, its subtasks open under it', JSON.stringify(back.map((one) => one.id)) === JSON.stringify(moved.map((one) => one.id)) && kidsUnder(back, parent.id), JSON.stringify(back.slice(0, 14)))

  // 5 An everyday user (the owner, 3 Dec): carries a Today task onto one of today's three, meaning to make it that
  // task's subtask. Right of the tree line the card says "Make it a subtask of …"; back over the row's left part it says
  // "Swap with …"; let go right, it is that task's subtask, drawn under it inside the three, and the three keep it.
  const t1 = await v('task:add', 'download the drive files', undefined, true)
  const t2 = await v('task:add', 'check the image domain', undefined, true)
  const t3 = await v('task:add', 'plan the week ahead', undefined, true)
  const c = await v('task:add', 'cover the images distribution', undefined, true)
  const d = await v('task:add', 'marinate on the sync suggestions', undefined, true)
  // The carried task first in Today, just under the three, so both are in view at any window height (a person drags
  // what they can see; the window may open shorter than asked on a small screen).
  await v('task:save', c.id, { sortOrder: -1e6 })
  await h.evaluate((ids) => localStorage.setItem(`three:${new Date().toLocaleDateString('en-CA')}`, JSON.stringify(ids)), [t1.id, t2.id, t3.id])
  // Drawn again with the three as set: off to Upcoming and back.
  await h.getByRole('tab', { name: 'Upcoming' }).first().click(); await h.waitForTimeout(700)
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(1200)
  const inThree = await h.evaluate((id) => document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"]`)?.getAttribute('data-row-drop') ?? null, t3.id)
  check('set up: "plan the week ahead" stands third in today\'s three', inThree === 'three:2', String(inThree))
  // The carried row scrolled near the three, as a person would have both in view.
  await h.evaluate((id) => document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' }), t3.id)
  await h.waitForTimeout(500)
  const cardWords = () => h.evaluate(() => document.querySelector('.mf-drag-picture [data-carried-card] [data-drag-label]')?.textContent ?? '')
  const lift = await rect(c.id)
  const slot = await rect(t3.id)
  await h.mouse.move(lift.x, lift.y); await h.mouse.down()
  for (const dy of [3, 6, 9]) (await h.mouse.move(lift.x, lift.y - dy), await shot('three'))
  // Up to the third of the three, the hand right of where it was picked up (one indent and more), as onto a row's right part.
  for (let n = 1; n <= 12; n++) (await h.mouse.move(lift.x + (60 * n) / 12, lift.y - 9 + ((slot.y - lift.y + 9) * n) / 12), await shot('three'))
  for (let n = 0; n < 6; n++) await shot('three')
  const right = await cardWords()
  check('over the right part of a three task, the card says "Make it a subtask of “plan the week ahead”"', right === 'Make it a subtask of “plan the week ahead”', right)
  // Back over the row's left part (where it was picked up, left to right): the slot's swap.
  for (let n = 1; n <= 6; n++) (await h.mouse.move(lift.x + 60 - (60 * n) / 6, slot.y), await shot('three'))
  for (let n = 0; n < 4; n++) await shot('three')
  const left = await cardWords()
  check('over its left part, the card says "Swap with “plan the week ahead”"', /^Swap with “plan the week ahead/.test(left), left)
  for (let n = 1; n <= 6; n++) (await h.mouse.move(lift.x + (60 * n) / 6, slot.y), await shot('three'))
  for (let n = 0; n < 4; n++) await shot('three')
  await h.mouse.up()
  for (let n = 0; n < 10; n++) await shot('three')
  await h.waitForTimeout(500)
  const nested = (await v('tasks')).find((one) => one.id === c.id)
  const drawn = await h.evaluate((id) => document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"]`)?.dataset.subtaskOf ?? null, c.id)
  const three = JSON.parse(await h.evaluate(() => localStorage.getItem(`three:${new Date().toLocaleDateString('en-CA')}`)))
  check('let go there, it is that task\'s subtask, drawn under it', nested?.stepOf === t3.id && drawn === t3.id, JSON.stringify({ stepOf: nested?.stepOf, drawn }))
  check('nothing was swapped: the three are as they were', three.join() === [t1.id, t2.id, t3.id].join(), three.join())

  // 6 The same from the menu: right-click a Today task, "Add a subtask" is there, and "Make it a subtask of…" opens a
  // picker of open tasks; a few words find "download the drive files", ↵ makes it its subtask.
  await h.evaluate((id) => document.querySelector(`[data-task-row][data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'center' }), d.id); await h.waitForTimeout(500)
  const other = await rect(d.id)
  await h.mouse.click(other.x, other.y, { button: 'right' }); await h.waitForTimeout(400)
  const lines = await h.getByRole('menuitem').allTextContents()
  check('its menu has "Add a subtask" and "Make it a subtask of…", and no "Add a step"', lines.some((one) => one.startsWith('Add a subtask')) && lines.some((one) => one.startsWith('Make it a subtask of…')) && !lines.some((one) => /Add a step/.test(one)), JSON.stringify(lines))
  await h.getByRole('menuitem', { name: /^Make it a subtask of…/ }).first().click(); await h.waitForTimeout(400)
  await h.keyboard.type('drive files'); await h.waitForTimeout(300)
  const first = await h.evaluate(() => document.querySelector('[data-subtask-picker] [data-subtask-parent]')?.getAttribute('data-subtask-parent') ?? null)
  check('the picker finds "download the drive files" by a few of its words, first', first === t1.id, String(first))
  await h.keyboard.press('Enter'); await h.waitForTimeout(800)
  const under = (await v('tasks')).find((one) => one.id === d.id)
  const pickerGone = await h.locator('[data-subtask-picker]').count()
  check('↵: it is now a subtask of "download the drive files", the picker gone', under?.stepOf === t1.id && pickerGone === 0, JSON.stringify({ stepOf: under?.stepOf, pickerGone }))
} catch (error) { check('ran', false, error.stack) } finally { await close() }
done()
