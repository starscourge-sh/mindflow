// Tasks as an everyday user keeps them in "Your order" (26 Nov). A task typed into "Add a task" lands at the top of
// Today's part, under Today's three, which stays as it was; "New tasks go: At the bottom" in Sort puts the next one last.
// Five tasks carried over many times ask "Carried over N times. What now?" under one row only, the most carried.
// The right-click menu names every quick date and priority under its mark, the priorities drawn as the tick's rings.
// Today's three is three fixed slots: carried in, swapped, reordered and out, the band keeps its height every frame,
// ends above the "Today" heading, and no row of the three lies on it. A task typed on Upcoming with no day is said to
// be added to Later, where it is. QA_SHOTS=dir keeps the frames, light and dark.
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/tasks-new-top.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 1000 })
const { h, v, go } = c
const shots = process.env.QA_SHOTS
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (ask) => { for (let i = 0; i < 40; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
/** Today's rows top to bottom, by title, Today's three left out. */
const todayPart = () => h.evaluate(() => {
  const head = [...document.querySelectorAll('[data-row-part]')].find((one) => one.dataset.rowPart === 'Today')
  const top = head?.getBoundingClientRect().bottom ?? 0
  return [...document.querySelectorAll('[data-task-row]')].filter((one) => one.getBoundingClientRect().top > top).map((one) => one.querySelector('[data-title]')?.textContent ?? '')
})
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  // A clean Today of the person's own: five plain tasks, five carried over again and again.
  for (const old of await v('tasks')) if (old.status === 'open') await v('task:save', old.id, { status: 'dropped' })
  const ids = []
  for (const [n, title] of ['Water the ferns', 'Call the bank', 'Post the letter', 'Book the dentist', 'Sort the receipts'].entries()) {
    const { id } = await v('task:add', `${title} today`); ids.push(id)
    await v('task:save', id, { rollovers: [6, 9, 5, 7, 0][n] })
  }
  // The three left empty for now (three empty slots), so every task here stands in Today's own part.
  await h.evaluate(() => (localStorage.setItem('view:tasks:today', JSON.stringify({ sort: 'manual', group: 'when' })), localStorage.setItem(`three:${new Date().toLocaleDateString('en-CA')}`, '[]')))
  await h.reload(); await wait(1500); await go('today'); await until(() => h.locator('[data-task-row]').count())
  await wait(600)

  // One question on show, under the most carried ("Call the bank", 9 times), never under all four.
  const asked = await h.evaluate(() => [...document.querySelectorAll('[data-task-ask="carried"]')].map((one) => one.closest('[data-task-row]')?.querySelector('[data-title]')?.textContent))
  check('one "Carried over… What now?" on show, under the most carried', asked.length === 1 && asked[0] === 'Call the bank', JSON.stringify(asked))

  // Typed into the add field: first in Today's part.
  const field = h.locator('[data-task-input]').first()
  await field.click(); await h.keyboard.type('Mend the gate'); await h.keyboard.press('Enter')
  await until(async () => (await todayPart()).includes('Mend the gate'))
  await wait(500)
  const first = await todayPart()
  check('a task typed in lands at the top of Today', first[0] === 'Mend the gate', JSON.stringify(first))
  if (shots) await c.both(`${shots}/new-top`)

  // Sort: "New tasks go: At the bottom", then the next one is last.
  await h.locator('[data-display]').first().click(); await wait(400)
  const row = h.getByText('New tasks go', { exact: true })
  check('Sort offers "New tasks go" in Your order', (await row.count()) > 0)
  if (await row.count()) {
    await row.locator('xpath=..').locator('button').first().click(); await wait(300)
    await h.getByRole('menuitem', { name: /At the bottom/ }).first().click().catch(() => {})
    await wait(300)
  }
  await h.keyboard.press('Escape'); await wait(300)
  check('the choice is kept', (await v('settings')).newTasksTop === false)
  await field.click(); await h.keyboard.type('Weed the beds'); await h.keyboard.press('Enter')
  await until(async () => (await todayPart()).includes('Weed the beds'))
  await wait(500)
  const last = await todayPart()
  check('with "At the bottom", the next lands last', last.at(-1) === 'Weed the beds', JSON.stringify(last))

  // The right-click menu: each quick choice named under its mark, priorities as rings.
  const title = h.locator('[data-task-row] [data-title]').first()
  await title.click({ button: 'right' }); await wait(500)
  const words = await h.evaluate(() => [...document.querySelectorAll('[role="group"] [role="menuitemradio"]')].map((one) => one.innerText.trim()))
  check('the menu names every quick date and priority', ['Today', 'Tomorrow', 'Next week', 'Maybe', 'More…', 'Urgent', 'High', 'Medium', 'Low', 'None'].every((one) => words.includes(one)), JSON.stringify(words))
  check('its priorities are the tick\'s rings, not bars', await h.evaluate(() => document.querySelectorAll('[role="menuitemradio"] [data-priority-ring]').length === 5))
  if (shots) await c.both(`${shots}/menu`)
  await h.keyboard.press('Escape'); await wait(300)

  // Today's three: a place of three fixed slots. Four carries (in onto an empty slot, swap onto a full one, reorder
  // within, out into Today), each read every 50 ms: the band's height never changes, it never reaches the "Today"
  // heading, and no row of the three lies on that heading. Over a full three, the card says "Swap with …".
  await h.evaluate((three) => localStorage.setItem(`three:${new Date().toLocaleDateString('en-CA')}`, JSON.stringify(three)), ids.slice(0, 2))
  await h.reload(); await wait(1500); await go('today'); await until(() => h.locator('[data-three-band]').count())
  await wait(600)
  check('an empty slot shows as one, with "Drop a task here"', await h.locator('[data-three-slot]').count() === 1 && /Drop a task here/.test(await h.locator('[data-three-slot]').first().innerText()))
  const box = (sel) => h.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: r.width, h: r.height } }, sel)
  const frame = () => h.evaluate(() => {
    const bands = [...document.querySelectorAll('[data-three-band]')].map((one) => one.getBoundingClientRect())
    const head = [...document.querySelectorAll('[data-row-part]')].find((one) => one.dataset.rowPart === 'Today')?.getBoundingClientRect()
    // The row in the hand goes where the pointer takes it, over the heading too: only the rows the three keep count.
    const three = [...document.querySelectorAll('[data-task-row][data-row-drop]')].filter((one) => one.dataset.id !== window.__carriedId).map((one) => one.getBoundingClientRect())
    const card = document.querySelector('[data-carried-card], [data-lifted]')?.textContent ?? ''
    // The carried row's own place: over a full slot, the task that slot gives up stands there, faded (26 Nov).
    const stand = document.querySelector('[data-stand-in]')
    // The slot aimed at shows the task coming in, faded (27 Nov); and where each of the three's places stands: none moves while carrying.
    const ghost = [...document.querySelectorAll('[data-three-ghost]')].map((one) => one.textContent ?? '').join('|')
    const slots = [...document.querySelectorAll('[data-row-drop^="three:"]')].map((one) => `${one.getAttribute('data-row-drop')}@${Math.round(one.getBoundingClientRect().top)}`).join(' ')
    return { ghost, slots, stand: stand ? { id: stand.getAttribute('data-stand-in'), text: stand.textContent ?? '' } : null, tall: Math.round(bands.reduce((n, one) => n + one.height, 0)), bottom: Math.max(...bands.map((one) => one.bottom)), head: head?.top ?? null, over: !!head && three.some((r) => r.bottom > head.top + 1 && r.top < head.bottom - 1), card }
  })
  // `at`: how far down the target the pointer comes to rest (a row's middle, held, makes a subtask; its top edge lands beside it).
  const carry = async (name, fromSel, toSel, at = 0.5) => {
    const a = await box(fromSel); const b = await box(toSel)
    await h.evaluate((s) => void (window.__carriedId = document.querySelector(s)?.closest('[data-task-row]')?.dataset.id ?? null), fromSel)
    const seen = [await frame()]
    await h.mouse.move(a.x + 60, a.y + 8); await h.mouse.down()
    // Each step on the way read too (`path`), so what it crossed can be told apart from where it came to rest.
    const path = []
    for (let i = 1; i <= 12; i++) { await h.mouse.move(a.x + 60, a.y + 8 + ((b.y + b.h * at - a.y - 8) * i) / 12); await wait(30); path.push(await frame()) }
    for (let t = 0; t < 500; t += 50) seen.push(await frame())
    if (shots) await c.both(`${shots}/three-${name}`)
    await h.mouse.up()
    for (let t = 0; t < 500; t += 50) { seen.push(await frame()); await wait(50) }
    check(`${name}: the three's band keeps its height every frame`, new Set(seen.map((one) => one.tall)).size === 1, JSON.stringify([...new Set(seen.map((one) => one.tall))]))
    check(`${name}: the band ends above the "Today" heading, and no row of the three lies on it`, seen.every((one) => one.head === null || (one.bottom <= one.head + 1 && !one.over)), JSON.stringify(seen.filter((one) => one.bottom > one.head + 1 || one.over).slice(0, 3)))
    return Object.assign(seen, { path })
  }
  // In: a Today task onto the empty slot.
  const into = await carry('in', `[data-task-row][data-id="${ids[3]}"] [data-title]`, '[data-three-slot]')
  check('in: onto an empty slot, nothing stands in the carried row\'s place', into.every((one) => !one.stand), JSON.stringify(into.find((one) => one.stand)))
  check('in: while held over the empty slot, it shows the carried task faded, and the three stay where they were', into.slice(1, 11).some((one) => one.ghost.length > 0) && into.slice(1, 11).every((one) => one.slots === into[0].slots), JSON.stringify({ ghosts: [...new Set(into.map((one) => one.ghost))], before: into[0].slots, seen: [...new Set(into.slice(1, 11).map((one) => one.slots))] }))
  check('in: the empty slot takes it', JSON.parse(await h.evaluate(() => localStorage.getItem(`three:${new Date().toLocaleDateString('en-CA')}`))).includes(ids[3]))
  await wait(500)
  // Swap: with the three full, another Today task onto slot 2; the card says "Swap with", and the gap it left in Today
  // holds the task slot 2 gives up, faded, so the trade shows (the owner, 26 Nov: an empty tinted band read as broken).
  const given = await h.evaluate(() => document.querySelector('[data-row-drop="three:1"]')?.getAttribute('data-id'))
  const givenTitle = await h.locator(`[data-row-drop="three:1"] [data-title]`).innerText()
  const incoming = await h.locator(`[data-task-row][data-id="${ids[4]}"] [data-title]`).innerText()
  const swap = await carry('swap', `[data-task-row][data-id="${ids[4]}"] [data-title]`, `[data-row-drop="three:1"]`)
  // The owner, 27 Nov: "no real good visual cue of what is about to happen ... why the items still can move out of the way".
  check('swap: while held over slot 2, the slot shows the carried task\'s title, faded', swap.slice(1, 11).some((one) => one.ghost.includes(incoming)), JSON.stringify({ incoming, ghosts: [...new Set(swap.map((one) => one.ghost))] }))
  check('swap: no row of the three moves while it is carried, every frame where it was before the drag', swap.slice(1, 11).every((one) => one.slots === swap[0].slots), JSON.stringify({ before: swap[0].slots, seen: [...new Set(swap.slice(1, 11).map((one) => one.slots))] }))
  check('swap: the card says "Swap with …" over a full slot', swap.some((one) => /Swap with/.test(one.card)), JSON.stringify(swap.map((one) => one.card).filter(Boolean).slice(0, 2)))
  check('swap: the gap holds the swapped-out task\'s title while aiming', swap.some((one) => one.stand?.id === given && one.stand.text.includes(givenTitle)), JSON.stringify({ given, givenTitle, stands: swap.map((one) => one.stand).filter(Boolean).slice(0, 2) }))
  await wait(500)
  // Reorder: slot 1 onto slot 3.
  await carry('reorder', '[data-row-drop="three:0"] [data-title]', '[data-row-drop="three:2"]')
  await wait(500)
  // Out: slot 1's task let go among Today's rows; its slot stays empty, never refused.
  const outId = await h.evaluate(() => document.querySelector('[data-row-drop="three:0"]')?.getAttribute('data-id'))
  const todayRow = await h.evaluate(() => { const head = [...document.querySelectorAll('[data-row-part]')].find((one) => one.dataset.rowPart === 'Today'); const row = [...document.querySelectorAll('[data-task-row]:not([data-row-drop])')].find((one) => one.getBoundingClientRect().top > (head?.getBoundingClientRect().bottom ?? 0)); return row?.getAttribute('data-id') })
  // Carried from slot 1 down across slots 2 and 3 (each lights with its ghost on the way), then let go in the list on the
  // top edge of Today's first row: the ghosts must not carry into the drop (27 Nov). Held on that row's middle instead, it
  // would rightly become that row's subtask, which also takes it out of the three.
  const out = await carry('out', '[data-row-drop="three:0"] [data-title]', `[data-task-row][data-id="${todayRow}"]`, 0.12)
  check('out: on its way it crossed slots 2 and 3, each showing it faded', out.path.some((one) => one.ghost.length > 0), JSON.stringify([...new Set(out.path.map((one) => one.ghost))]))
  check('out: never refused', !out.some((one) => /Tick it/.test(one.card)), JSON.stringify(out.map((one) => one.card).filter(Boolean).slice(0, 2)))
  // Read until it holds (at most 2 s), and said in full when it does not: the three as kept, the slots drawn, a ghost left.
  const after = async () => ({ kept: JSON.parse(await h.evaluate(() => localStorage.getItem(`three:${new Date().toLocaleDateString('en-CA')}`))), slots: await h.locator('[data-three-slot]').count(), ghosts: await h.locator('[data-three-ghost]').count() })
  let left = await after()
  for (let i = 0; i < 20 && (left.kept.includes(outId) || left.slots !== 1); i++) (await wait(100), (left = await after()))
  const outTask = (await v('tasks')).find((one) => one.id === outId)
  check('out: it leaves the three, its slot empty, no ghost left, and stands in the list as a task of its own', !left.kept.includes(outId) && left.slots === 1 && left.ghosts === 0 && !outTask?.stepOf, JSON.stringify({ outId, stepOf: outTask?.stepOf ?? null, ...left }))

  // Item 117 (the Grok hunt, 9 Dec): a task typed on Upcoming with no day said "Added to Upcoming, with no day yet" and
  // went to Later. The notice names the list it is on, and it is there.
  await go('upcoming'); await wait(800)
  await h.locator('input[placeholder^="Add a task"]').first().click()
  await h.keyboard.type('Oil the quarry gate', { delay: 15 })
  await h.keyboard.press('Enter')
  const notice = await until(() => h.evaluate(() => (document.body.innerText.match(/Added to [^\n]{0,80}/) ?? [])[0] ?? ''))
  await go('later'); await wait(800)
  const onLater = await h.evaluate(() => [...document.querySelectorAll('[data-task-row]')].some((one) => one.textContent?.includes('Oil the quarry gate')))
  check('a task typed on Upcoming with no day: the notice says Later, and it is on Later', /^Added to Later/.test(notice) && onLater, JSON.stringify({ notice, onLater }))
} finally {
  await c.close()
}
done()
