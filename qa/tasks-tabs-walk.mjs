// Tasks' tabs walked one after another, as the user did (23 Nov: "something confusing ... only obvious when you move
// through them"): the bar's controls stand still from tab to tab, the count is what is shown, "On hold" is one folded
// list at the foot of each tab with its dates in quiet ink, and the carried-over card picks a day in place.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { spelled } from '../src/main/dates.ts'
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 900 })
const { h, close } = s
h.setDefaultTimeout(8000)
// Rows (or cards) named `names`, read in every frame as `act` ticks them off: how tall each stood, how many heights it
// was drawn at between whole and shut, and the last it was seen at. A row that is cut away has none between.
const leaving = async (kind, names, act) => {
  await h.evaluate(({ kind, names }) => {
    const rows = names.map((name) => { const one = [...document.querySelectorAll(kind)].find((el) => el.getClientRects().length && el.textContent.includes(name)); return one?.closest('[data-index]') ?? one?.closest('.mf-more > *') ?? one }).filter(Boolean)
    window.__leaving = new Promise((done) => {
      const out = rows.map(() => []), till = performance.now() + 1800
      const read = () => {
        rows.forEach((row, i) => row.isConnected && out[i].push(Math.round(row.getBoundingClientRect().height * 10) / 10))
        if (performance.now() < till) requestAnimationFrame(read)
        else done(out.map((all) => ({ whole: all[0], between: new Set(all.filter((one) => one > 1 && one < all[0] - 1)).size, last: all.at(-1) })))
      }
      requestAnimationFrame(read)
    })
  }, { kind, names })
  await act()
  return await h.evaluate(() => window.__leaving)
}
// What main asks of the book while `act` runs, counted by the words of each question: a tick reads the tasks, not the
// gems and the questions with them, and the settings are read once a write, not by every timer and gate that asks. Main
// held, every window's keys and pointer wait. Counted, so a busy Mac reads the same. `plan`: how SQLite finds each gem's card.
const mainAsks = async (act) => {
  await s.electron.evaluate(() => {
    const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
    const asked = (globalThis.__asked = { settings: 0, gems: 0, questions: 0, stats: 0, plan: null, prepare: DatabaseSync.prototype.prepare })
    DatabaseSync.prototype.prepare = function (sql) {
      const said = String(sql)
      if (said === 'select key, value from settings') asked.settings++
      if (/as clues[\s\S]*order by remembered_at desc$/.test(said)) (asked.gems++, (asked.plan = asked.prepare.call(this, `explain query plan ${said}`).all().map((one) => one.detail).filter((one) => / k /.test(one))))
      if (/kind = 'question'[\s\S]*order by captured_at desc$/.test(said)) asked.questions++
      if (/^select title, body, fields from captures where captured_at >= /.test(said)) asked.stats++
      return asked.prepare.call(this, said)
    }
  })
  await act()
  return await s.electron.evaluate(() => { const { prepare, ...asked } = globalThis.__asked; process.getBuiltinModule('node:sqlite').DatabaseSync.prototype.prepare = prepare; return asked })
}
// How many weeks of the month's run were drawn again while `act` ran: React hands an element new props each time the part
// it is in is drawn, so a week whose number still holds the ones it had was left alone. (Counted by the week numbers worked
// out, the page's own heading was counted as twelve more: 24 Dec.)
const weeksDrawn = async (act) => {
  await h.evaluate(() => {
    const props = (one) => one[Object.keys(one).find((key) => key.startsWith('__reactProps$'))]
    const was = [...document.querySelectorAll('[data-month-run] [data-week-number]')].map((one) => [one, props(one)])
    window.__weeks = () => was.filter(([one, had]) => one.isConnected && props(one) !== had).length
  })
  await act()
  return await h.evaluate(() => window.__weeks())
}
const shutsSoftly = (rows) => rows.length > 0 && rows.every((one) => one.whole > 20 && one.between >= 3 && one.last <= 4)
try {
  // A first-timer's sandbox at 900 tall, as it opens: the welcome line and the week's digest both want the sidebar's
  // corner. One card at a time, and the list above keeps a dozen rows or more (13 Dec: the two stacked left 10 at 900
  // and 3 at 700; a moment's card made three).
  await h.waitForTimeout(2500)
  const corner = await h.evaluate(() => {
    const list = document.querySelector('[data-side-scroll]').getBoundingClientRect()
    const rows = [...document.querySelectorAll('[data-side-scroll] [data-side-row]')].filter((one) => { const r = one.getBoundingClientRect(); return r.height > 0 && r.top >= list.top && r.bottom <= list.bottom }).length
    const cards = [...(document.querySelector('[data-corner-dock]')?.children ?? [])].filter((one) => one.getBoundingClientRect().height > 0).length
    return { rows, cards, list: Math.round(list.height) }
  })
  check('the sandbox at 900 tall: one card in the sidebar\'s corner at a time, the list keeps 12 rows or more', corner.cards <= 1 && corner.rows >= 12, JSON.stringify(corner))
  await s.v('settings:set', { carryAsk: 2 })
  // Tasks' first opening brings its tip line under the page: the tabs at the foot stand over it from the frame it takes its
  // room. They glided up after it, on the tip's own words for a third of a second (22 Dec).
  await h.evaluate(() => {
    // A second and a half from the tip's first frame, however long the page took to come (counted from the press, a busy Mac's
    // walk was over before the tip was there, and nothing was read, 25 Dec). Eight seconds at most.
    let till = performance.now() + 8000
    window.__onTip = { frames: 0, over: [], done: false }
    const read = () => {
      const [tabs, tip] = ['[data-float-switch]', '[data-hint-line]'].map((one) => document.querySelector(one)?.getBoundingClientRect())
      if (tabs?.height && tip?.height) { if (!window.__onTip.frames) till = performance.now() + 1500; window.__onTip.frames++; if (tabs.bottom > tip.top + 1) window.__onTip.over.push(Math.round(tabs.bottom - tip.top)) }
      if (performance.now() < till) requestAnimationFrame(read)
      else window.__onTip.done = true
    }
    requestAnimationFrame(read)
  })
  const pressed = Date.now()
  await h.locator('aside [data-side-row]', { hasText: /^Tasks/ }).first().click()
  await h.locator('[data-page] [data-task-row]').first().waitFor()
  console.log(`note  Tasks' first opening, from the press to its rows: ${Date.now() - pressed} ms`)
  await h.waitForFunction(() => window.__onTip.done, null, { timeout: 12000 })
  const onTip = await h.evaluate(() => window.__onTip)
  check('Tasks opened the first time: its tabs never stand on its tip line', onTip.frames > 10 && onTip.over.length <= 1, JSON.stringify({ frames: onTip.frames, over: onTip.over.slice(0, 12) }))
  // A fresh start's leftovers: some on hold, as on the user's book.
  const at = await h.evaluate(() => new Date().toISOString())
  // Light subtasks (item 286) are counted nowhere: steps under a task, never tasks to go.
  const open = (await s.v('tasks')).filter((t) => t.status === 'open' && !t.light)
  for (const one of open.filter((t) => !t.dueAt).concat(open.filter((t) => t.recurrence)).slice(0, 6)) await s.v('task:hold', one.id, at)
  const bar = () => h.evaluate(() => {
    const box = (sel) => { const r = document.querySelector(`[data-page] header ${sel}`)?.getBoundingClientRect(); return r && r.width ? Math.round(r.left) : null }
    const said = document.querySelector('[data-page] header')?.textContent?.match(/(\d+) to go/)?.[1]
    // A full subtask drawn under its task is a task to go and counts (item 113: folding never changes a number); a row
    // drawn there that is not this tab's own (light, done, on another list: data-guest) does not, nor one on hold.
    const held = document.querySelector('[data-on-hold]')
    const last = [...document.querySelectorAll('[data-task-row], [data-on-hold]')].at(-1)
    return { display: box('[data-display]'), search: box('input'), said: said ? Number(said) : null, heldOpen: held?.getAttribute('aria-expanded'), heldLast: !!held && last === held }
  })
  // The rows counted, read down the whole list as a person scrolls it with the wheel: the list draws only the rows near
  // the window (VirtualList), so read where it stood Upcoming's 12 tasks were 8 rows, the rest still below (round 4, 14 Dec).
  const rowsDown = async () => {
    const ids = new Set()
    const read = () => h.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-task-row]')]
      let at = rows[0]?.parentElement
      while (at && !(at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY))) at = at.parentElement
      const box = rows[0]?.getBoundingClientRect()
      return { ids: rows.filter((r) => !r.hasAttribute('data-set-aside') && !r.hasAttribute('data-guest') && !r.hasAttribute('data-done-today')).map((r) => r.dataset.id), end: !at || at.scrollTop + at.clientHeight >= at.scrollHeight - 2, top: at?.scrollTop ?? 0, x: box ? box.left + 40 : 0, y: box ? Math.max(box.top, at?.getBoundingClientRect().top ?? 0) + 60 : 0 }
    })
    let now = await read()
    now.ids.forEach((id) => ids.add(id))
    const spot = { x: now.x, y: now.y }
    for (let i = 0; i < 25 && !now.end; i++) {
      await h.mouse.move(spot.x, spot.y); await h.mouse.wheel(0, 400); await h.waitForTimeout(250)
      const was = now.top
      now = await read()
      now.ids.forEach((id) => ids.add(id))
      if (now.top === was) break
    }
    for (let i = 0; i < 25 && now.top > 0; i++) { await h.mouse.wheel(0, -800); await h.waitForTimeout(200); now = await read() }
    return ids.size
  }
  const seen = {}
  for (const tab of ['Today', 'Upcoming', 'Later', 'Routines', 'All']) {
    await h.getByRole('tab', { name: tab }).first().click(); await h.waitForTimeout(900)
    seen[tab] = await bar()
    seen[tab].kids = await h.locator('[data-task-row][data-subtask-of]').count()
    seen[tab].fold = await h.locator('[data-fold-all]').first().getAttribute('data-fold-all').catch(() => null)
    if (tab !== 'All') seen[tab].rows = await rowsDown()
  }
  // A first look at each tab: every task with subtasks starts folded, its subtasks under its count, never laid open
  // (the owner, 21 Dec: "on every page that supports it, it should not start expanded").
  check('every Tasks tab starts with subtasks folded under their task', Object.values(seen).every((one) => one.kids === 0) && Object.values(seen).some((one) => one.fold === 'unfold'),
    JSON.stringify(Object.fromEntries(Object.entries(seen).map(([tab, one]) => [tab, { kids: one.kids, fold: one.fold }]))))
  const lefts = new Set(Object.values(seen).map((one) => `${one.display}`))
  check('the bar\'s Sort button stands in one place on every tab, Today included', lefts.size === 1 && !lefts.has('null'), JSON.stringify(seen))
  // All's list is long enough that VirtualList leaves some rows unmounted; the header still counts every open
  // task that is not on hold (tasks IPC drops held ones). Smaller tabs keep the drawn-row check.
  const openFree = (await s.v('tasks')).filter((t) => t.status === 'open' && !t.light).length
  const held = (await s.v('tasks:held')).length
  check("\"N to go\" counts the tasks shown, never those folded in Maybe", held > 0 && seen.All?.said === openFree && Object.entries(seen).every(([tab, one]) => tab === 'All' || one.said === null || one.said === one.rows), JSON.stringify({ seen, openFree, held }))
  check('"Maybe" is folded and last on every tab that has it', Object.values(seen).filter((one) => one.heldOpen).every((one) => one.heldOpen === 'false' && one.heldLast), JSON.stringify(seen))

  // "New" is All's own filter, never a tab beside it (the owner, 20 Dec: "why cant 'new' be a tab/filter on 'all'"): on,
  // All is what was made in the last two days, the newest on top; left for another tab and come back to, it is still on.
  const tabNames = await h.locator('[data-list-tabs] [role="tab"]').allInnerTexts()
  await h.getByRole('tab', { name: 'All', exact: true }).first().click(); await h.waitForTimeout(700)
  const newChip = () => h.locator('[data-page="alltasks"]').getByRole('button', { name: 'New', exact: true }).first()
  await newChip().click(); await h.waitForTimeout(700)
  const topRow = () => h.locator('[data-page="alltasks"] [data-task-row]').first().getAttribute('data-id')
  const newest = (await s.v('tasks')).filter((t) => t.status === 'open' && !t.light && !t.stepOf).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const firstNew = await topRow()
  await h.getByRole('tab', { name: 'Upcoming' }).first().click(); await h.waitForTimeout(700)
  await h.keyboard.press('Meta+['); await h.waitForTimeout(900)
  const cameBack = { on: await newChip().getAttribute('aria-pressed'), top: await topRow() }
  check('"New" is a filter on All, no tab of its own: newest first, and Back finds it still on', !tabNames.some((one) => one.trim() === 'New') && firstNew === newest?.id && cameBack.on === 'true' && cameBack.top === firstNew,
    JSON.stringify({ tabNames, firstNew, newest: newest?.id, cameBack }))
  await newChip().click(); await h.waitForTimeout(500)

  // Three picked in a window as wide as the owner's: what can be done with them stands on the header's line, not behind
  // its ⋯. In one too narrow for that it folds, and let go, the list's own Sort is back on the line at once.
  const picks = h.locator('[data-page="alltasks"] [data-task-row]:not([data-subtask-of]) button[data-row][data-id]')
  const onLine = (name) => h.locator('header').getByRole('button', { name }).filter({ visible: true }).count()
  const line = {}
  for (const width of [1190, 1000]) {
    await s.size(width, 900); await h.waitForTimeout(600)
    for (const at of [0, 1, 2]) await picks.nth(at).click({ modifiers: ['Meta'], position: { x: 60, y: 10 } })
    await h.waitForTimeout(500)
    const picked = await onLine(/^Complete 3/)
    await h.keyboard.press('Escape'); await h.waitForTimeout(500)
    line[width] = { picked, sort: await onLine(/Display/) }
  }
  await s.size(1300, 900); await h.waitForTimeout(400)
  check('three tasks picked on All: their actions stand on the header line, and let go, Sort is back on it, in a narrower window too',
    line[1190].picked === 1 && line[1190].sort === 1 && line[1000].sort === 1, JSON.stringify(line))

  // A task in Today's three whose one subtask is done (the owner, 12 Dec: "says it has a sub item, but when i click it
  // there is no collapse"): an everyday user clicks its "1/1" count and it folds; clicks again and sees the done
  // subtask, struck, inside the three's paper.
  const parent = await s.v('task:add', 'Check the jackhammer run', null, true)
  const first = await s.v('task:light', parent.id, 'Record the first loom')
  await s.v('task:done', first)
  await h.evaluate((id) => { const d = new Date(); const key = `three:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; localStorage.setItem(key, JSON.stringify([id])); localStorage.setItem(`${key}:n`, '3'); window.dispatchEvent(new CustomEvent('haligtree:today-order')) }, parent.id)
  await h.getByRole('tab', { name: 'Upcoming' }).first().click(); await h.waitForTimeout(500)
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(900)
  const count = h.locator(`[data-kids-fold="${parent.id}"]`).first()
  const said = (await count.textContent())?.replace(/\s+/g, '')
  // Subtasks start folded (the owner, 21 Dec): the done one waits under the count; the count opens it, then folds it.
  const folded = !(await h.locator(`[data-task-row][data-id="${first}"]`).count())
  // Rested on, the count's tip never lies over the task's name (it did, 22 Dec).
  await count.hover(); await h.waitForTimeout(1200)
  const hid = await h.evaluate((id) => {
    // The name's letters, not the air its line keeps over and under them.
    const line = document.querySelector(`[data-task-row][data-id="${id}"] [data-title]`), box = line?.getBoundingClientRect()
    const air = line ? (box.height - parseFloat(getComputedStyle(line).fontSize)) / 2 : 0
    const name = box && { left: box.left, right: box.right, top: box.top + air, bottom: box.bottom - air }
    const tip = [...document.querySelectorAll('[data-slot="tooltip-content"]')].map((one) => one.getBoundingClientRect()).find((one) => one.width > 1)
    return { tip: !!tip, over: !!name && !!tip && tip.left < name.right && tip.right > name.left && tip.top < name.bottom && tip.bottom > name.top, name: name && [name.top, name.bottom].map(Math.round), at: tip && [tip.top, tip.bottom].map(Math.round) }
  }, parent.id)
  check('the tip on a task\'s count of subtasks leaves the task\'s name in sight', hid.tip && !hid.over, JSON.stringify(hid))
  await count.click(); await h.waitForTimeout(700)
  const opened = await h.evaluate(([p, k]) => {
    const kid = document.querySelector(`[data-task-row][data-id="${k}"]`)
    const band = [...document.querySelectorAll('[data-three-band]')].map((one) => one.getBoundingClientRect())
    const r = kid?.getBoundingClientRect()
    return { expanded: document.querySelector(`[data-kids-fold="${p}"]`)?.getAttribute('aria-expanded'), under: kid?.getAttribute('data-subtask-of'), ticked: kid?.querySelector('[data-task-tick]')?.getAttribute('aria-checked'), inBand: !!r && band.some((b) => r.top >= b.top - 1 && r.bottom <= b.bottom + 1) }
  }, [parent.id, first])
  check('a count of one done subtask ("1/1") opens it under its task, ticked, inside the three\'s paper', said === '1/1' && opened.expanded === 'true' && opened.under === parent.id && opened.ticked === 'true' && opened.inBand, JSON.stringify({ said, ...opened }))
  check('…and before the click it waited folded under the count', folded, '')

  // A subtask without the right-click menu (the owner, 12 Dec: "a plus sine next to to the number on the left for easy
  // creation of subtasks"): an everyday user points at the first of the three, clicks the + that shows beside its
  // number, types, ↵, and it is that task's subtask, its folded subtasks opened to show it. Then a power user does the
  // same on keys: J to the row, S, the words, ↵.
  const madeUnder = async (words) => (await s.v('tasks')).find((t) => t.title === words && t.status === 'open')?.stepOf
  await h.locator(`[data-task-row][data-id="${parent.id}"] [data-title]`).first().hover(); await h.waitForTimeout(300)
  const plus = h.locator(`[data-task-row][data-id="${parent.id}"] [data-add-subtask]`).first()
  const plusShown = await plus.evaluate((el) => getComputedStyle(el).visibility === 'visible' && getComputedStyle(el).cursor === 'pointer').catch(() => false)
  await plus.click(); await h.waitForTimeout(700)
  const lineOpen = await h.evaluate((p) => ({ caret: !!document.activeElement?.closest(`[data-write-line][data-steps-of="${p}"]`), unfolded: document.querySelector(`[data-kids-fold="${p}"]`)?.getAttribute('aria-expanded') }), parent.id)
  await h.keyboard.type('call the bank'); await h.keyboard.press('Enter'); await h.waitForTimeout(900)
  check('pointing at one of the three shows a + by its number; clicked, its subtasks open and "call the bank" ↵ is its subtask', plusShown && lineOpen.caret && lineOpen.unfolded === 'true' && (await madeUnder('call the bank')) === parent.id, JSON.stringify({ plusShown, ...lineOpen, under: await madeUnder('call the bank') }))
  await h.keyboard.press('Escape'); await h.waitForTimeout(500)
  await h.mouse.move(5, 5)
  for (let n = 0; n < 30 && !(await h.locator(`[data-task-row][data-id="${parent.id}"][data-cursor]`).count()); n++) (await h.keyboard.press('j'), await h.waitForTimeout(60))
  await h.keyboard.press('s'); await h.waitForTimeout(600)
  await h.keyboard.type('bring the forms'); await h.keyboard.press('Enter'); await h.waitForTimeout(900)
  check('…and on keys: J to the task, S, "bring the forms" ↵ is its subtask too', (await madeUnder('bring the forms')) === parent.id, JSON.stringify({ under: await madeUnder('bring the forms') }))
  await h.keyboard.press('Escape'); await h.waitForTimeout(500)
  // On a subtask, its + writes the new one right under it (the owner, 15 Dec: "no, plus needs to add under that task"):
  // pointed at "call the bank", its + opens the line under that row, never at the foot of the task's subtasks, and
  // "ring the school" ↵ lands between it and "bring the forms".
  const bank = (await s.v('tasks')).find((t) => t.title === 'call the bank' && t.status === 'open')?.id
  await h.locator(`[data-task-row][data-id="${bank}"] [data-title]`).first().hover(); await h.waitForTimeout(300)
  await h.locator(`[data-task-row][data-id="${bank}"] [data-add-subtask]`).first().click(); await h.waitForTimeout(700)
  const under = await h.evaluate(() => {
    const line = document.activeElement?.closest('[data-write-line]')
    const rows = [...document.querySelectorAll('[data-task-row], [data-write-line]')]
    return { caret: !!line, above: line ? rows[rows.indexOf(line) - 1]?.getAttribute('data-id') ?? null : null }
  })
  await h.keyboard.type('ring the school'); await h.keyboard.press('Enter'); await h.waitForTimeout(1200)
  await h.keyboard.press('Escape'); await h.waitForTimeout(500)
  const sisters = (await s.v('tasks')).filter((t) => t.stepOf === parent.id && t.status === 'open').sort((a, b) => a.sortOrder - b.sortOrder).map((t) => t.title)
  check('a subtask\'s + opens the line right under that subtask, and what is typed there ↵ stays there, above the subtasks after it',
    under.caret && under.above === bank && sisters.indexOf('ring the school') === sisters.indexOf('call the bank') + 1 && sisters.indexOf('bring the forms') > sisters.indexOf('ring the school'),
    JSON.stringify({ ...under, bank, sisters }))
  // Folded again, as the walk below expects to find it.
  if ((await count.getAttribute('aria-expanded')) === 'true') (await count.click(), await h.waitForTimeout(700))

  // A subtask moved to the Bin from its task's list, then Undo (the owner, 12 Dec: "the task came back but as its own
  // task...?"): it is that task's subtask again, in the same place.
  const second = await s.v('task:light', parent.id, 'Write the notes')
  await h.waitForTimeout(500)
  await count.click(); await h.waitForTimeout(700)
  const before = (await s.v('tasks')).find((t) => t.id === second)
  await h.locator(`[data-task-row][data-id="${second}"] [data-title]`).first().click({ button: 'right' }); await h.waitForTimeout(400)
  await h.getByRole('menuitem', { name: /Move to the Bin/ }).first().click(); await h.waitForTimeout(900)
  await h.getByRole('button', { name: 'Undo' }).first().click(); await h.waitForTimeout(1200)
  const back = (await s.v('tasks')).find((t) => t.id === second)
  const row = await h.locator(`[data-task-row][data-id="${second}"]`).first().getAttribute('data-subtask-of').catch(() => null)
  check('a subtask binned from its task\'s list comes back from Undo as that task\'s subtask, in its place', back?.status === 'open' && back?.stepOf === parent.id && back?.sortOrder === before?.sortOrder && row === parent.id, JSON.stringify({ before: { stepOf: before?.stepOf, sortOrder: before?.sortOrder }, back: { status: back?.status, stepOf: back?.stepOf, sortOrder: back?.sortOrder }, row }))

  // A priority given to a subtask from its right-click menu (the owner, 12 Dec: "i picked 'high prioity' and the
  // subtasks disappeard?"): a full subtask now, still counted, and still drawn open under its task in the paper.
  await h.locator(`[data-task-row][data-id="${second}"] [data-title]`).first().click({ button: 'right' }); await h.waitForTimeout(400)
  await h.getByRole('menuitemradio', { name: /^High/ }).first().click(); await h.waitForTimeout(1200)
  const high = await h.evaluate(([p, k]) => {
    const kid = document.querySelector(`[data-task-row][data-id="${k}"]`)
    const band = [...document.querySelectorAll('[data-three-band]')].map((one) => one.getBoundingClientRect())
    const r = kid?.getBoundingClientRect()
    return { expanded: document.querySelector(`[data-kids-fold="${p}"]`)?.getAttribute('aria-expanded'), under: kid?.getAttribute('data-subtask-of'), inBand: !!r && band.some((b) => r.top >= b.top - 1 && r.bottom <= b.bottom + 1) }
  }, [parent.id, second])
  const level = (await s.v('tasks')).find((t) => t.id === second)?.priority
  check('a subtask given High from its menu stays open under its task, inside the three\'s paper', level === 2 && high.expanded === 'true' && high.under === parent.id && high.inBand, JSON.stringify({ level, ...high }))

  // One subtask, one look (the owner, 13 Dec: "inconsistencies buddy"): an everyday user with a task whose subtask has
  // a priority, a length and focus time spent opens the task's page beside the list. The page's row has the list's
  // parts in the list's order: the High ring, the length chip right after the name, the time spent under it; the list
  // says the plan once (the chip, never "of 30 min" too); the done subtask is struck on both; right-clicked, both
  // rows give the one task menu; and "Subtasks" stands right under the description, not a third of a page below it.
  // A task of the example book's with focus time on it, the most first, made the subtask.
  const timed = (await s.v('sessions:spent')).spent
  const withTime = (await Promise.all(Object.keys(timed).map((id) => s.v('task', id)))).filter((t) => t && !t.stepOf && !t.recurrence && t.id !== parent.id && t.status !== 'dropped')
  const oxy = withTime.sort((a, b) => timed[b.id][0] - timed[a.id][0])[0]
  if (!oxy) throw new Error(`no task with focus time in the example book: ${JSON.stringify(timed).slice(0, 300)}`)
  // Out from any hold or hiding, so it stands in the list under its task.
  if (oxy.heldAt) await s.v('task:back', oxy.id)
  if (oxy.snoozedUntil) await s.v('task:save', oxy.id, { snoozedUntil: null })
  // Planned for less than it took, so its time runs over the plan.
  const plan = Math.max(1, Math.floor(timed[oxy.id][0] / 60_000 / 3))
  if (oxy.status !== 'open') await s.v('task:save', oxy.id, { status: 'open' })
  await s.v('task:save', oxy.id, { priority: 2 })
  await s.v('task:save', oxy.id, { stepOf: parent.id, estimate: plan })
  await s.v('task:save', parent.id, { rollovers: 6 })
  // Both tagged #dev, as the owner's six were under their "dev" task.
  await s.v('task:save', parent.id, { title: 'Check the jackhammer run #dev' })
  await s.v('task:save', oxy.id, { title: `${oxy.title.replace(/\s*#dev\b/, '')} #dev` })
  await h.waitForTimeout(900)
  const rowOf = (where) => h.evaluate(([where, id, title]) => {
    const row = where === 'list' ? document.querySelector(`[data-task-row][data-id="${id}"]`) : [...document.querySelectorAll('[data-open] [data-subtask-row]')].find((one) => one.querySelector('[data-subtask]')?.value.startsWith(title))
    if (!row) return null
    const tick = row.querySelector('[data-task-tick]')
    const name = where === 'list' ? row.querySelector('[data-title]') : row.querySelector('[data-subtask]')
    const chip = row.querySelector('[data-length-chip]')
    const spent = row.querySelector('[data-task-spent]')
    return {
      priority: tick?.getAttribute('data-priority') ?? null, ring: tick && getComputedStyle(tick).borderTopColor,
      gap: name && chip ? Math.round(chip.getBoundingClientRect().left - name.getBoundingClientRect().right) : null,
      spent: spent?.textContent.trim() ?? null, meta: row.querySelector('[data-task-meta]')?.textContent.trim() ?? null,
      tags: [...(row.querySelector('[data-task-meta]')?.querySelectorAll('[data-tag]') ?? [])].map((one) => one.textContent.replace(/^#/, '').trim())
    }
  }, [where, oxy.id, oxy.title.slice(0, 12)])
  const inList = await rowOf('list')
  await h.locator(`[data-task-row][data-id="${parent.id}"] [data-title]`).first().click(); await h.waitForTimeout(1200)
  const onPage = await rowOf('page')
  // In the narrow list beside the page, the subtask with a length chip keeps its name readable: at least 60% of its row's
  // text width (or all of its words, where they are shorter), the chip going under the name rather than squeezing it to
  // "Send the…" beside "~4 h 50 min" (19 Dec frames).
  const squeezed = await h.evaluate((id) => {
    const row = document.querySelector(`[data-task-row][data-id="${id}"] [data-row]`)
    const name = row?.querySelector('[data-task-title] > [data-title]')
    if (!row || !name) return { row: !!row, name: !!name }
    const width = row.getBoundingClientRect().width, own = name.getBoundingClientRect().width
    // Shorter words stand on one line, whole: they need no more room than they have.
    const oneLine = name.getBoundingClientRect().height < parseFloat(getComputedStyle(name).lineHeight) * 1.5
    return { share: Math.round((own / width) * 100), oneLine, width: Math.round(width), chip: row.querySelector('[data-length-chip]')?.textContent.trim() ?? null }
  }, oxy.id)
  check('…and in the narrow list beside it, the subtask\'s name keeps at least 60% of its row beside its length chip', (squeezed.share >= 60 || squeezed.oneLine) && !!squeezed.chip, JSON.stringify(squeezed))
  check('a subtask on its task\'s page has its row\'s parts: the High ring in the same colour, the length chip right after its name, its time spent under it',
    !!inList && !!onPage && onPage.priority === '2' && onPage.ring === inList.ring && onPage.gap !== null && onPage.gap < 24 && !!onPage.spent && onPage.spent === inList.spent, JSON.stringify({ inList, onPage }))
  // A name too long for its line takes a second one: it was cut at its length chip ("Send the Los Alamos budg"), and the
  // days over the narrow list beside it broke onto two lines and ran into each other ("Sat 26Sun 27", 22 Dec).
  const whole = await h.evaluate(() => ({
    cut: [...document.querySelectorAll('[data-open] [data-subtask]')].filter((one) => one.scrollWidth > one.clientWidth + 1 || one.scrollHeight > one.clientHeight + 1).map((one) => one.value),
    rows: document.querySelectorAll('[data-open] [data-subtask]').length,
    days: [...document.querySelectorAll('[data-span-strip="week"] [data-span-day]')].map((one) => {
      // The words themselves, not the boxes round them: a box over its number is as wide as the column.
      const words = document.createTreeWalker(one, NodeFilter.SHOW_TEXT), boxes = []
      while (words.nextNode()) { const range = document.createRange(); range.selectNodeContents(words.currentNode); if (words.currentNode.data.trim()) boxes.push(...range.getClientRects()) }
      const column = one.getBoundingClientRect()
      return { lines: new Set(boxes.map((box) => Math.round(box.top))).size, over: Math.round(Math.max(...boxes.map((box) => Math.max(column.left - box.left, box.right - column.right)))) }
    })
  }))
  check('…every subtask\'s name on the page is whole, and the days over the narrow list all stand alike, each inside its own column',
    whole.rows >= 5 && !whole.cut.length && whole.days.length === 7 && new Set(whole.days.map((one) => one.lines)).size === 1 && whole.days.every((one) => one.over <= -1), JSON.stringify(whole))
  // Its task's tag is said once, on the task (the owner, 13 Dec: "dev" on every one of six subtasks under a "dev" task).
  check('…and neither row repeats its task\'s "#dev" under the subtask', !!inList && !!onPage && !inList.tags.includes('dev') && !onPage.tags.includes('dev'), JSON.stringify({ list: inList?.tags, page: onPage?.tags }))
  check('…and its row says the plan once: "~30 min" on the chip, the time spent with no "of 30 min" beside it', !!inList?.spent && !/ of /.test(inList.spent), JSON.stringify(inList))
  const struck = await h.evaluate(() => {
    const done = document.querySelector('[data-open] [data-subtask-done]')?.parentElement?.querySelector('[data-mirror]')
    return done ? getComputedStyle(done).textDecorationLine : null
  })
  check('…a done subtask on the page is struck through, as in the list', struck === 'line-through', String(struck))
  const room = await h.evaluate(() => {
    const words = document.querySelector('[data-open] [data-editor-kind="description"] .ProseMirror')?.lastElementChild?.getBoundingClientRect()
    const head = [...document.querySelectorAll('[data-open] h3')].find((one) => one.textContent.trim().startsWith('Subtasks'))?.getBoundingClientRect()
    if (!words || !head) return null
    return Math.round(head.top - words.bottom)
  })
  check('…"Subtasks" stands right under the description, not a third of a page below it', room !== null && room < 72, String(room))
  // One more written there: read as any task is, its day taken out of its name, and still under its task ("Wrap the plates
  // today" lit "today", then kept the word and no day, 22 Dec).
  await h.locator('[data-open] [data-subtask-new]').first().click(); await h.keyboard.type('Ring the venue tomorrow'); await h.keyboard.press('Enter'); await h.waitForTimeout(900)
  const venue = (await s.v('tasks')).find((t) => t.title.startsWith('Ring the venue'))
  check('…a subtask typed there with a day takes the day and stays under its task', venue?.title === 'Ring the venue' && venue.stepOf === parent.id && !!venue.dueAt && new Date(venue.dueAt).toDateString() === new Date(Date.now() + 864e5).toDateString(), JSON.stringify(venue && { title: venue.title, dueAt: venue.dueAt, under: venue.stepOf === parent.id }))
  if (venue) await s.v('task:unmake', venue.id, false, [], [])
  await h.locator('[data-open] [data-subtask-new]').first().evaluate((el) => el.blur()); await h.waitForTimeout(400)
  const menuOf = async (target) => {
    await target.click({ button: 'right' }); await h.waitForTimeout(450)
    const rows = await h.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemradio"]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim().split(/\s(?=[⌥⌘⇧⌫])/)[0]))
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    return rows
  }
  const pageMenu = (await menuOf(h.locator('[data-open] [data-subtask-row]').filter({ has: h.locator(`[data-subtask][aria-label^="Step: ${oxy.title.slice(0, 12)}"]`) }).locator('[data-subtask]').first())).filter((one) => !/^Move (up|down)/.test(one))
  const listMenu = await menuOf(h.locator(`[data-task-row][data-id="${oxy.id}"] [data-title]`).first())
  // The field's own "Paste" (its words are written in) is the page's only extra.
  const onlyPage = pageMenu.filter((one) => !listMenu.includes(one) && !/^Paste/.test(one)), onlyList = listMenu.filter((one) => !pageMenu.includes(one))
  check('…right-clicked, the subtask gives the same menu on its task\'s page as in the list, "Move to the Bin" in both, never "Delete"', pageMenu.length > 6 && !onlyPage.length && !onlyList.length && pageMenu.some((one) => one.startsWith('Move to the Bin')) && !pageMenu.includes('Delete'), JSON.stringify({ onlyPage, onlyList, rows: pageMenu.length }))
  // Ticking one of its subtasks takes nothing from the task's own row: its "Carried 6×" stays (the owner, 13 Dec: it
  // vanished at 1/6).
  await h.locator(`[data-task-row][data-id="${oxy.id}"] [data-task-tick]`).first().click(); await h.waitForTimeout(1200)
  const carriedNow = await h.locator(`[data-task-row][data-id="${parent.id}"] [data-carried]`).first().getAttribute('data-carried').catch(() => null)
  check('…and ticking a subtask leaves its task\'s "Carried 6×" on its row', carriedNow === '6', String(carriedNow))
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(900)
  // The same tick from the task's page, where the owner ticked it: the count stays on the task's row there too.
  await h.locator('[data-open] [data-subtask-row]').filter({ has: h.locator(`[data-subtask][aria-label^="Step: ${oxy.title.slice(0, 12)}"]`) }).locator('[data-task-tick]').first().click(); await h.waitForTimeout(1200)
  const carriedPage = await h.locator(`[data-task-row][data-id="${parent.id}"] [data-carried]`).first().getAttribute('data-carried').catch(() => null)
  check('…ticked on its task\'s page, its task\'s "Carried 6×" stays on the row too', carriedPage === '6', String(carriedPage))
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(900)

  // A name the book knows, lit pink in a subtask (the owner, 13 Dec, "yes" to a tip): pointed at, the tip says what it
  // is; "Not a name" there turns the tint off.
  await s.v('task:light', parent.id, 'Reread Jane Austen'); await h.waitForTimeout(1200)
  const tint = await h.evaluate(() => { const r = document.querySelector('[data-open] [data-subtask-row] mark[data-name-tint]')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })
  if (tint) (await h.mouse.move(tint.x - 30, tint.y), await h.mouse.move(tint.x, tint.y, { steps: 4 }), await h.waitForTimeout(500))
  const tipSaid = await h.locator('[data-name-tip]').first().textContent().catch(() => null)
  // The tip stands beside the name, on its own row: it covered the subtask under it (13 Dec frames).
  const tipOver = await h.evaluate(() => {
    const tip = document.querySelector('[data-name-tip]')?.getBoundingClientRect()
    const mine = document.querySelector('[data-open] [data-subtask-row] mark[data-name-tint]')?.closest('[data-subtask-row]')
    if (!tip || !mine) return ['no tip']
    return [...document.querySelectorAll('[data-open] [data-subtask-row], [data-open] input, [data-open] textarea')].filter((one) => !mine.contains(one) && !one.contains(mine)).filter((one) => {
      const r = one.getBoundingClientRect()
      return r.width && r.right > tip.left && r.left < tip.right && r.bottom > tip.top + 1 && r.top < tip.bottom - 1
    }).map((one) => (one.textContent || one.getAttribute('placeholder') || one.tagName).trim().slice(0, 30))
  })
  check('…its tip stands on the name\'s own row, over no other subtask or field', tipOver.length === 0, JSON.stringify(tipOver))
  if (tipSaid) (await h.locator('[data-name-not]').first().click(), await h.waitForTimeout(700))
  const stillLit = await h.locator('[data-open] [data-subtask-row] mark[data-name-tint]').count()
  check('a known name lit in a subtask says what it is when pointed at, and "Not a name" turns the tint off', !!tint && /Jane Austen, a person in your book/.test(tipSaid ?? '') && stillLit === 0, JSON.stringify({ tint, tipSaid, stillLit }))
  // A first-timer who pressed "Not a name" by mistake takes it back from the notice: the name is lit again.
  await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click({ timeout: 3000 }).catch(() => null); await h.waitForTimeout(700)
  const litAgain = await h.locator('[data-open] [data-subtask-row] mark[data-name-tint]').count()
  check('…and "Undo" on its notice lights the name again', litAgain > 0, String(litAgain))
  // Its time, on the subtask's own page (the owner, 13 Dec, "Focus so far": "looks like just text vomit"): the time once,
  // large; the 30 min planned and the time over it as one bar; no line saying the time again, no "ran its full length".
  await h.locator(`[data-task-row][data-id="${oxy.id}"] [data-title]`).first().click(); await h.waitForTimeout(1500)
  const focusCard = await h.evaluate(() => {
    const card = document.querySelector('[data-task-focus]')
    if (!card) return null
    const big = card.querySelector('.text-2xl')?.textContent.trim() ?? ''
    const text = card.innerText.replace(/\s+/g, ' ')
    return { big, times: big ? text.split(big).length - 1 : 0, bar: !!card.querySelector('[data-plan-bar][data-over] [data-plan-over]'), full: /full length/.test(text), axis: card.querySelector('[data-focus-bars]') ? [...card.querySelectorAll('[data-bars-axis] > span')].map((one) => ({ said: one.textContent, cut: one.scrollWidth > one.clientWidth })) : null, said: /One bar a session/.test(text), text: text.slice(0, 160) }
  })
  check('a task\'s "Focus so far" says its time once, its plan and the time over it as one bar, and never "ran its full length"; its session bars say under them which session each is (the owner, 14 Dec: five bars with no labels)', !!focusCard && focusCard.times === 1 && focusCard.bar && !focusCard.full && (focusCard.axis === null || (focusCard.said && focusCard.axis.length === 2 && focusCard.axis.every((one) => /\d/.test(one.said) && !one.cut))), JSON.stringify(focusCard))
  {
    const shut = h.locator('[data-close-beside]').first()
    if (await shut.isVisible().catch(() => false)) (await shut.click(), await h.waitForTimeout(600))
  }
  // A task done every day: its length is for one day of it, its focus here is all of them, so no bar sets one against the
  // other (it said “10 min planned, 4 h 40 min over” for a month of keeping to it).
  {
    const wall = (await s.v('tasks')).find((t) => t.title.startsWith('Chip at the wall') && t.recurrence)
    await s.send('task', wall?.id); await h.waitForTimeout(1500)
    const daily = await h.evaluate(() => { const card = [...document.querySelectorAll('[data-task-focus]')].find((one) => one.checkVisibility()); return card ? { bar: !!card.querySelector('[data-plan-bar]'), text: card.innerText.replace(/\s+/g, ' ').slice(0, 120) } : null })
    check('a task done every day says its focus so far, and never as time over the length of one day', !!wall?.estimate && !!daily && !daily.bar && /session/.test(daily.text) && !/over|planned/.test(daily.text), JSON.stringify({ length: wall?.estimate, daily }))
    const shut = h.locator('[data-close-beside]').first()
    if (await shut.isVisible().catch(() => false)) (await shut.click(), await h.waitForTimeout(600))
  }

  // A first-timer writes straight into an empty place of the three (the owner, 12 Dec: "i should be able to add a task
  // into the top list directly"): two of the three chosen, a click on the third's empty slot, the words, ↵, and it is
  // the third, set for today.
  const vet = await s.v('task:add', 'Ring the vet', null, true)
  await h.evaluate((ids) => { const d = new Date(); localStorage.setItem(`three:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, JSON.stringify(ids)); window.dispatchEvent(new CustomEvent('haligtree:today-order')) }, [parent.id, vet.id])
  await h.waitForTimeout(900)
  await h.locator('[data-three-slot]').first().click(); await h.waitForTimeout(400)
  // A time still ahead today whenever the gate runs: "6pm" typed after six means tomorrow, as it should.
  await h.keyboard.type('call Mum 11:59pm'); await h.keyboard.press('Enter'); await h.waitForTimeout(1500)
  const mum = (await s.v('tasks')).find((t) => t.title.startsWith('call Mum') && t.status === 'open')
  const slotAt = await h.evaluate((id) => { const d = new Date(); return JSON.parse(localStorage.getItem(`three:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`) ?? '[]').indexOf(id) }, mum?.id)
  const mumBand = await h.evaluate((id) => { const r = document.querySelector(`[data-task-row][data-id="${id}"]`)?.getBoundingClientRect(); return !!r && [...document.querySelectorAll('[data-three-band]')].some((b) => { const one = b.getBoundingClientRect(); return r.top >= one.top - 1 && r.bottom <= one.bottom + 1 }) }, mum?.id)
  const sixPm = mum?.dueAt && new Date(mum.dueAt)
  check('an empty place of the three takes a task written in it: "call Mum 11:59pm", ↵, and it is the third of the three, today at 11:59pm', slotAt === 2 && mumBand && !!sixPm && sixPm.getHours() === 23 && sixPm.toDateString() === new Date().toDateString(), JSON.stringify({ title: mum?.title, due: mum?.dueAt, slotAt, mumBand }))

  // Come back to Today from another page: the three's paper stands behind every one of their rows from the first frame
  // that shows them, never growing after rows that already stand below it.
  await s.go('home'); await h.waitForTimeout(600)
  await h.evaluate(() => {
    const seen = (window.__threePaper = { frames: 0, bare: [] })
    const start = performance.now()
    const look = () => {
      const three = JSON.parse(Object.entries(localStorage).filter(([key]) => /^three:[\d-]+$/.test(key)).sort().at(-1)?.[1] ?? '[]')
      const rows = [...document.querySelectorAll('[data-pane] [data-task-row]')].filter((row) => (three.includes(row.dataset.id) || three.includes(row.dataset.subtaskOf)) && row.getBoundingClientRect().height)
      const bands = [...document.querySelectorAll('[data-three-band]')].map((one) => one.getBoundingClientRect())
      if (rows.length) seen.frames++
      const out = rows.filter((row) => { const r = row.getBoundingClientRect(); return !bands.some((b) => r.top >= b.top - 1.5 && r.bottom <= b.bottom + 1.5) })
      if (out.length) seen.bare.push(`${Math.round(performance.now() - start)} ms: ${out.length} of ${rows.length}`)
      if (performance.now() - start < 2500) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await s.go('alltasks'); await h.waitForTimeout(2600)
  const paper = await h.evaluate(() => window.__threePaper)
  check('opening Today, the three\'s paper stands behind all their rows in every frame', paper.frames > 20 && paper.bare.length === 0, JSON.stringify({ frames: paper.frames, bare: paper.bare.slice(0, 6), many: paper.bare.length }))

  // A power user renames a subtask by double-clicking its name: the words picked, typed over, ↵ keeps them.
  await h.locator(`[data-task-row][data-id="${second}"] [data-title]`).first().dblclick(); await h.waitForTimeout(300)
  const field = h.locator(`[data-task-rename="${second}"]`)
  const picked = await field.evaluate((el) => document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length).catch(() => false)
  await h.keyboard.type('Write the release notes'); await h.keyboard.press('Enter'); await h.waitForTimeout(900)
  const renamed = (await s.v('tasks')).find((t) => t.id === second)?.title
  const shows = await h.locator(`[data-task-row][data-id="${second}"] [data-title]`).first().textContent()
  check('a double-click on a subtask\'s name renames it in place: words picked, ↵ keeps the new name in the card', picked && renamed === 'Write the release notes' && shows?.trim() === 'Write the release notes', JSON.stringify({ picked, renamed, shows }))
  // Its page open beside, its name typed there: the row under the card follows each key, before it is saved.
  await h.locator(`[data-task-row][data-id="${second}"] [data-title]`).first().click(); await h.waitForTimeout(900)
  // To the line's end as a Mac person goes there, ⌘→ (End is not line end on a Mac: it left the caret where the click
  // put it, and " twice" landed mid-name, "Write the releas twicee notes", while the check only asked for "twice").
  await h.locator('[data-task-name] [contenteditable="true"]').first().click(); await h.keyboard.press('Meta+ArrowRight'); await h.keyboard.type(' twice'); await h.waitForTimeout(300)
  // Its name, “Add a tag”, its description and “Subtasks” stand on one left edge, beside the list and in a wide window
  // (22 Dec frames: the description began 4px in, a line's width in on a wide page).
  const taskEdges = () => h.evaluate(() => {
    const page = [...document.querySelectorAll('[data-open]')].find((one) => one.checkVisibility() && one.querySelector('[data-task-name]'))
    const words = (el) => { if (!el) return null; const range = document.createRange(); range.selectNodeContents(el); const box = [...range.getClientRects()].find((one) => one.width > 0); return Math.round((box ?? el.getBoundingClientRect()).left) }
    const inside = (el) => el && Math.round(el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingLeft))
    return { name: words(page?.querySelector('[data-task-name] [contenteditable] p')), tag: inside(page?.querySelector('[data-task-tags] [data-tag-add]')) ?? null, description: inside(page?.querySelector('[data-editor-kind="description"] .tiptap')), subtasks: words([...page?.querySelectorAll('section *') ?? []].find((one) => !one.children.length && one.textContent.trim() === 'Subtasks')) }
  })
  const edgeSets = [await taskEdges()]
  await s.size(1900, 900); await h.waitForTimeout(600); edgeSets.push(await taskEdges())
  await s.size(1300, 900); await h.waitForTimeout(600)
  check('an open task’s name, “Add a tag”, description and “Subtasks” start on one left edge, beside its list and in a wide window',
    edgeSets.every((one) => [one.name, one.description, one.subtasks].every((x) => typeof x === 'number') && Math.max(...Object.values(one).filter((x) => x !== null)) - Math.min(...Object.values(one).filter((x) => x !== null)) <= 1), JSON.stringify(edgeSets))
  const follows = (await h.locator(`[data-task-row][data-id="${second}"] [data-title]`).first().textContent())?.trim()
  const typedNow = (await h.locator('[data-task-name] [contenteditable="true"]').first().textContent())?.trim()
  const savedNow = (await s.v('tasks')).find((t) => t.id === second)?.title
  // A notice still up as the page opened beside the list stands over none of its controls: "One of today's three ·
  // Open · Undo" sat on the page's "Add a subtask" line at its foot (13 Dec frames).
  const noticeOver = await h.evaluate(() => {
    const toast = document.querySelector('[data-toast]')
    if (!toast) return { toast: null }
    const at = toast.getBoundingClientRect()
    const hits = new Set()
    for (let y = at.top + 3; y < at.bottom - 2; y += 6) for (let x = at.left + 3; x < at.right - 2; x += 12) {
      const under = document.elementsFromPoint(x, y).find((one) => !toast.contains(one) && !one.closest('[data-toast]'))
      const control = under?.closest('button, a[href], input, textarea, [role="button"], [role="tab"], [contenteditable="true"]')
      if (control && control.getBoundingClientRect().height <= 96) hits.add((control.getAttribute('aria-label') || control.getAttribute('placeholder') || control.textContent || control.tagName).trim().slice(0, 40))
    }
    return { toast: toast.textContent.slice(0, 60), over: [...hits] }
  })
  check('a notice up as the task\'s page opens covers none of its controls', !noticeOver.over?.length, JSON.stringify(noticeOver))
  check('…and typed on its page, the row under the card follows the words before they are saved', follows === 'Write the release notes twice' && follows === typedNow && savedNow === 'Write the release notes', JSON.stringify({ follows, typedNow, savedNow }))
  // Its details beside it, wheeled to their end as a person reaching the Reminder does: the floating "New" stands on
  // none of its choices (it stood on the Reminder's "Pull" and "Alert", 13 Dec frames). Since 16 Dec (7028702ee, the
  // owner: "the pages being abruply cut like this is getting annoying") the column runs to the window's foot under its
  // fade and keeps New's room after its last row, so at rest New may stand over its foot; the end is where it must not.
  const side = h.locator('[data-open] > aside').first()
  const sideBox = await side.boundingBox()
  if (sideBox) { const under = await h.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return el ? `${el.tagName.toLowerCase()}${el.closest('[data-open] > aside') ? '' : ' outside'}` : 'none' }, { x: sideBox.x + 24, y: sideBox.y + 48 })
    // Over its first rows, by their labels: a wheel over a picker in its middle turns the picker, not the column.
    await h.mouse.move(sideBox.x + 24, sideBox.y + 48); console.log(`wheeled over ${under}`)
    // Wheeled as a person does, a few turns until it stops: one long turn glides only part of the way in the time given.
    for (let turn = 0; turn < 4 && await side.evaluate((one) => one.scrollTop + one.clientHeight < one.scrollHeight - 2); turn++) { await h.mouse.wheel(0, 1500); await h.waitForTimeout(500) }; await h.waitForTimeout(700) }
  const underNew = await h.evaluate(() => {
    const fab = document.querySelector('div[data-new-float] button')?.getBoundingClientRect()
    if (!fab) return ['no New']
    const aside = document.querySelector('[data-open] > aside')
    if (aside && aside.scrollTop + aside.clientHeight < aside.scrollHeight - 2) return [`not at its end (${Math.round(aside.scrollTop)} of ${aside.scrollHeight - aside.clientHeight})`]
    return [...document.querySelectorAll('[data-open] > aside button')].filter((one) => {
      // Only what shows: a choice scrolled past the column's foot is not under New.
      const box = one.closest('aside').getBoundingClientRect()
      const r = one.getBoundingClientRect()
      const top = Math.max(r.top, box.top), bottom = Math.min(r.bottom, box.bottom)
      return r.width > 0 && bottom > top && r.right > fab.left && r.left < fab.right && bottom > fab.top && top < fab.bottom && one.checkVisibility()
    }).map((one) => one.textContent.trim() || one.getAttribute('aria-label'))
  })
  check('…its details beside it, wheeled to their end: "New" stands on none of their choices', underNew.length === 0, underNew.join(', '))
  // A task with no subtasks and no description: "Subtasks" stands a section's gap under the hint "Add a description…",
  // as far as "Subtasks" stands under "For this" (24px), never pressed against it: the hint wraps to two lines here, and
  // its second line ran down to 9px over the heading (13 Dec). The hint's lines measured as drawn in the hint's own type.
  const hintGap = () => h.evaluate(() => {
    const para = document.querySelector('[data-open] [data-editor-kind="description"] .ProseMirror > p.is-editor-empty')
    const head = [...document.querySelectorAll('[data-open] h3')].find((one) => one.textContent.trim().startsWith('Subtasks'))
    if (!para || !head) return { para: !!para, head: !!head }
    const css = getComputedStyle(para, '::before')
    const twin = Object.assign(document.createElement('div'), { textContent: para.dataset.placeholder })
    Object.assign(twin.style, { position: 'fixed', left: '-9999px', top: '0', width: `${para.clientWidth}px`, font: css.font, lineHeight: css.lineHeight, letterSpacing: css.letterSpacing, whiteSpace: 'normal' })
    document.body.append(twin)
    const tall = twin.getBoundingClientRect().height
    twin.remove()
    return { lines: Math.round(tall / parseFloat(css.lineHeight)) || null, gap: Math.round(head.getBoundingClientRect().top - (para.getBoundingClientRect().top + tall)) }
  })
  const gap = await hintGap()
  check('a task with nothing under it: "Subtasks" stands a section\'s gap (20 to 32px) under "Add a description…"', gap.gap >= 20 && gap.gap <= 32, JSON.stringify(gap))
  await h.keyboard.press('Enter'); await h.waitForTimeout(800)
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  // Its page put away again, as a person would with its ×, so the list has its width back.
  const shut = h.locator('[data-close-beside]').first()
  if (await shut.isVisible().catch(() => false)) (await shut.click(), await h.waitForTimeout(600))
  // In a window 900 wide, a task opened from the list takes the whole page and the list is put away: Tasks' tabs go
  // with the list, never floating over the page's Log ("Add a thought…") and Focus bars (13 Dec).
  await s.size(900, 900); await h.waitForTimeout(900)
  await h.locator(`[data-task-row][data-id="${second}"] [data-title]`).first().click(); await h.waitForTimeout(1200)
  const over = await h.evaluate(() => {
    const open = !!document.querySelector('[data-open]')?.getBoundingClientRect().width
    const pill = document.querySelector('[data-float-switch]')
    if (!pill || !pill.getBoundingClientRect().width) return { open, over: [] }
    const at = pill.getBoundingClientRect()
    const hits = new Set()
    for (let y = at.top + 2; y < at.bottom - 1; y += 5) for (let x = at.left + 2; x < at.right - 1; x += 10) {
      const under = document.elementsFromPoint(x, y).find((one) => !pill.contains(one) && one.closest('[data-open]') && (one.textContent.trim() || one.matches('button, input, [contenteditable]')) && one.children.length < 4)
      if (under) hits.add(under.textContent.trim().slice(0, 30) || under.tagName)
    }
    return { open, over: [...hits] }
  })
  check('at 900 wide, the open task\'s page has nothing drawn over it: the Tasks tabs float over none of it', over.open && !over.over.length, JSON.stringify(over))
  if (await shut.isVisible().catch(() => false)) (await shut.click(), await h.waitForTimeout(600))
  await s.size(1300, 900); await h.waitForTimeout(900)
  // How long a task takes, set from its row's chip: the lengths' track fades only over a length partly out of view, never
  // over the words of a whole one (13 Dec: a set fade lay over the chips' words at the track's edge).
  {
    const pickRow = h.locator('[data-task-row]').filter({ has: h.locator('[data-length-pick]') }).first()
    await pickRow.hover().catch(() => {}); await h.waitForTimeout(300)
    await pickRow.locator('[data-length-pick]').first().click().catch(() => {}); await h.waitForTimeout(900)
    const fade = await h.evaluate(() => {
      const track = document.querySelector('[data-length-tiles] [class*="overflow-x-auto"]')
      if (!track) return { track: false }
      const mask = track.style.maskImage || track.style.webkitMaskImage || getComputedStyle(track).maskImage || ''
      const box = track.getBoundingClientRect()
      const px = (one) => (one.endsWith('rem') ? parseFloat(one) * parseFloat(getComputedStyle(document.documentElement).fontSize) : parseFloat(one))
      const left = /^linear-gradient\(to right, (?:transparent|rgba\(0, 0, 0, 0\)), (?:black|rgb\(0, 0, 0\)) ([\d.]+(?:px|rem))/.exec(mask)
      const right = /(?:black|rgb\(0, 0, 0\)) calc\(100% - ([\d.]+(?:px|rem))\), (?:transparent|rgba\(0, 0, 0, 0\))\)$/.exec(mask)
      const from = left ? box.left + px(left[1]) : box.left, to = right ? box.right - px(right[1]) : box.right
      // A whole length lying in a fade: its words show faded though nothing of it is out of view.
      const under = [...track.children].map((one) => ({ words: one.textContent.trim() || one.querySelector('input')?.placeholder, r: one.getBoundingClientRect() }))
        .filter(({ r }) => r.width && r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && (r.left < from - 0.5 || r.right > to + 0.5)).map(({ words }) => words)
      return { faded: !!(left || right), under, mask: mask.slice(0, 90) }
    })
    check('a task\'s lengths: the track fades over no whole length\'s words', fade.track !== false && fade.faded && !fade.under.length, JSON.stringify(fade))
    await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  }
  // Back on All, where the walk above left off: its tasks on hold, opened: dates in quiet ink, never a red "Late". At
  // the foot of the list, scrolled to.
  // What was done today is one number on every tab that says it: Today said "1 done today" beside All's "8 done today".
  const doneSaid = () => h.evaluate(() => document.querySelector('[data-page] header')?.textContent?.match(/(\d+) done today/)?.[1] ?? null)
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(900)
  const doneOnToday = await doneSaid()
  await h.getByRole('tab', { name: 'All' }).first().click(); await h.waitForTimeout(900)
  const doneOnAll = await doneSaid()
  check('"done today" is the same number on Today and on All', doneOnAll !== null && doneOnToday === doneOnAll, JSON.stringify({ doneOnToday, doneOnAll }))
  // A routine ticked opens again for its next day, and is still done today: counted here, and named by Close the day,
  // which left every routine out and said "Five done" the evening Tasks said "8 done today" (22 Dec).
  const daily = (await s.v('tasks')).find((t) => t.recurrence && t.status === 'open' && !t.heldAt && !t.stepOf)
  await h.locator(`[data-task-row][data-id="${daily?.id}"] [data-task-tick]`).first().click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(1200)
  const withDaily = await doneSaid()
  await h.keyboard.press('Meta+k'); await h.waitForTimeout(500); await h.keyboard.type('Close the day'); await h.waitForTimeout(700); await h.keyboard.press('Enter'); await h.waitForTimeout(1500)
  const evening = await h.evaluate((name) => {
    const part = document.querySelector('[data-close-done]')
    return { opening: document.querySelector('[data-close-day] header')?.innerText.match(/(\w+(?:-\w+)?) done/)?.[1]?.toLowerCase() ?? null, names: !!part?.innerText.includes(name), more: part?.innerText.match(/and (\d+) more/)?.[1] ?? null }
  }, daily?.title.split(/\s#/)[0])
  // Its name says evening only in the evening: closed early, it is the day alone.
  const named = await h.evaluate(() => ({ title: document.querySelector('[data-close-day] h2')?.textContent.trim(), hour: new Date().getHours() }))
  check('Close the day calls it the evening only from five until four in the morning', / evening$/.test(named.title ?? '') === (named.hour >= 17 || named.hour < 4), JSON.stringify(named))
  await h.keyboard.press('Escape'); await h.waitForTimeout(700)
  // Between midnight and four Close the day closes the evening before, whose count is another day's: there only its name is asked for (23 Dec, the walk run at 02:50).
  const sameDay = named.hour >= 4
  check('a routine ticked is one more done today, and Close the day says the same number', Number(withDaily) === Number(doneOnAll) + 1 && (!sameDay || evening.opening === spelled(Number(withDaily)).toLowerCase()) && (evening.names || !!evening.more), JSON.stringify({ doneOnAll, withDaily, evening, daily: daily?.title, sameDay }))
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(900)
  await h.mouse.move(700, 500); for (let n = 0; n < 12; n++) await h.mouse.wheel(0, 800); await h.waitForTimeout(600)
  await h.locator('[data-on-hold]').first().click(); await h.waitForTimeout(600)
  const ink = await h.evaluate(() => { const meta = document.querySelector('[data-set-aside] [data-task-meta] span'); const quiet = document.createElement('span'); quiet.className = 'text-muted-foreground'; document.body.append(quiet); const want = getComputedStyle(quiet).color; quiet.remove(); return { got: meta && getComputedStyle(meta).color, want } })
  check('a task on hold shows its dates in quiet ink', !!ink.got && ink.got === ink.want, JSON.stringify(ink))
  // Its heading says plainly what holding means and where to drag (the owner, 13 Dec: "Not counted until dragged up" was
  // vague: what is not counted, dragged up where).
  const holdSaid = (await h.locator('[data-on-hold]').first().textContent())?.replace(/\s+/g, ' ') ?? ''
  check('"Maybe" says what it means: left out of the count, dragged above its line to count again', /count/.test(holdSaid) && /above this line/.test(holdSaid) && !/dragged up/.test(holdSaid), holdSaid)
  // What it can do is a button in its heading, seen once it is open: it was a menu of one row behind a right-click (22 Dec).
  check('“Maybe” open says how to bring its tasks back, in sight', /^Bring (it|all) back$/.test(((await h.locator('[data-bring-all-back]').first().innerText().catch(() => '')) ?? '').trim()))
  await h.locator('[data-on-hold]').first().click(); await h.waitForTimeout(400)
  // An everyday user with Vim on opens a task on Today and pushes the wheel over its page, both ways (the owner, 12 Dec:
  // "if i scroll up on the page, the content snaps up"): its first push gave the task's words column the room kept for
  // "New", and "Subtasks" jumped 60px up with no glide. Read every 50 ms: it moves only as far as the page scrolls.
  // Whichever box scrolls it: its words' column where the page is wide (ui.tsx OpenWords, [data-grow]), the
  // whole task's page where it is narrow and its details stand under its words, or the page round it. Read from one box
  // only, the walk called the narrow page's plain scroll a snap of exactly each turn of the wheel (19 Dec).
  await h.evaluate(() => { localStorage.setItem('vim', 'on'); window.dispatchEvent(new StorageEvent('storage', { key: 'vim', newValue: 'on' })) })
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(900)
  await h.locator('[data-task-row]:not([data-set-aside]) button[data-row] [data-title]').first().click(); await h.waitForTimeout(1200)
  // The word “Normal” is given no room of its own there: "Subtasks" stood 40px lower with Vim on than off (22 Dec).
  const vimGap = await hintGap()
  check('…and as near with Vim on', vimGap.gap >= 20 && vimGap.gap <= 32, JSON.stringify(vimGap))
  const subtasks = () => h.evaluate(() => {
    const head = [...document.querySelectorAll('[data-open] h3')].find((one) => one.textContent.trim().startsWith('Subtasks'))
    let top = 0
    for (let box = head?.parentElement; box; box = box.parentElement) top += box.scrollTop
    return { y: head ? head.getBoundingClientRect().top : null, top, by: head && [...document.querySelectorAll('[data-open], [data-open] *')].find((one) => one.scrollTop && one.contains(head))?.getAttributeNames().filter((name) => name.startsWith('data-')).join(' ') }
  })
  const aim = await h.evaluate(() => {
    const head = [...document.querySelectorAll('[data-open] h3')].find((one) => one.textContent.trim().startsWith('Subtasks'))?.getBoundingClientRect()
    return head ? { x: head.left + 120, y: head.top - 40 } : null
  })
  const frames = []
  if (aim) {
    await h.mouse.move(aim.x, aim.y)
    for (const dy of [120, 240, -120, 360, -360, 120]) { await h.mouse.wheel(0, dy); for (let n = 0; n < 6; n++) { frames.push(await subtasks()); await h.waitForTimeout(50) } }
  }
  const snaps = frames.slice(1).map((one, n) => Math.round((one.y - frames[n].y + (one.top - frames[n].top)) * 10) / 10).filter((moved) => Math.abs(moved) > 1)
  check('a Vim user wheeling over an open task: "Subtasks" moves only as the page scrolls, never snaps', !!aim && frames.length > 30 && snaps.length === 0, JSON.stringify({ aim, snaps, first: frames[0], last: frames.at(-1) }))
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  await h.evaluate(() => { localStorage.setItem('vim', 'off'); window.dispatchEvent(new StorageEvent('storage', { key: 'vim', newValue: 'off' })) })
  {
  // An everyday user picks three tasks and right-clicks them: the same menu as one task's (the owner, 12 Dec: "why the
  // inconsistency"), its Priority circles the same five, and High given there makes all three High. Its islands are one
  // task's in the same order, less one at most: "Do" holds only "Mark 3 done" for several, and an island of one line
  // joins its neighbour (lib/menu-fold.ts; the owner, 17 Dec: never a group of one line).
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(900)
  // Open tasks of their own (a done subtask under a card is drawn struck, and takes no priority).
  const listed = () => h.locator('[data-task-row]:not([data-set-aside]):not([data-subtask-of]):not([data-done-today]) button[data-row][data-id]').evaluateAll((all) => [...new Set(all.map((one) => one.dataset.id))])
  if ((await listed()).length < 3) { await h.getByRole('tab', { name: 'All' }).first().click(); await h.waitForTimeout(900) }
  const three = (await listed()).slice(0, 3)
  const row = (id) => h.locator(`[data-task-row] button[data-row][data-id="${id}"]`).first()
  const menuOn = async (id) => {
    await row(id).click({ button: 'right', position: { x: 60, y: 10 } })
    await h.waitForSelector('[role=menu] [role=menuitem]', { timeout: 5000 }).catch(() => {}); await h.waitForTimeout(200)
    return h.evaluate(() => ({
      islands: [...document.querySelectorAll('[role=menu] [data-menu-group]')].map((one) => one.dataset.menuGroup),
      circles: [...document.querySelectorAll('[role=menu] [role=group][aria-label="Its priority"] [role=menuitemradio]')].map((one) => one.textContent.trim()),
      done: [...document.querySelectorAll('[role=menu] [role=menuitem]')].map((one) => one.textContent.trim()).find((one) => /^Mark .* done/.test(one)) ?? null
    }))
  }
  const alone = await menuOn(three[0])
  await h.keyboard.press('Escape'); await h.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {})
  for (const id of three) await row(id).click({ modifiers: ['Meta'], position: { x: 60, y: 10 } })
  await h.waitForTimeout(300)
  const many = await menuOn(three[1])
  check('three tasks picked, right-clicked: the same islands and Priority circles as one task\'s menu, and "Mark 3 done"',
    three.length === 3 && alone.circles.length === 5 && JSON.stringify(many.circles) === JSON.stringify(alone.circles) && many.islands.every((one, at) => alone.islands.includes(one) && (at === 0 || alone.islands.indexOf(one) > alone.islands.indexOf(many.islands[at - 1]))) && many.islands.length >= alone.islands.length - 1 && /^Mark 3 done/.test(many.done ?? ''), JSON.stringify({ three, alone, many }))
  await h.locator('[role=menu] [role=group][aria-label="Its priority"] [role=menuitemradio]', { hasText: /^High$/ }).first().click().catch(() => {})
  await h.waitForTimeout(800)
  const after = (await s.v('tasks')).filter((t) => three.includes(t.id))
  const levels = after.map((t) => t.priority)
  check('…and High there makes all three High', levels.length === 3 && levels.every((one) => one === 2), JSON.stringify(after.map((t) => ({ p: t.priority, status: t.status, step: !!t.stepOf, light: t.light, held: !!t.heldAt, title: t.title.slice(0, 20) }))))
  // Picked again, given a length together: one task's menu and several's are one list of lines, so "How long each takes",
  // "Repeat" and the rest are there too (the owner, 20 Dec: "id like a short cut to bulk"), and one ⌘Z takes it all back.
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  const lengths = async () => { const all = await s.v('tasks'); return three.map((id) => all.find((t) => t.id === id)?.estimate ?? null) }
  const lengthsWere = await lengths()
  for (const id of three) await row(id).click({ modifiers: ['Meta'], position: { x: 60, y: 10 } })
  await h.waitForTimeout(300)
  await menuOn(three[1])
  const repeatToo = await h.getByRole('menuitem', { name: 'Repeat' }).count()
  await h.getByRole('menuitem', { name: /^How long each takes/ }).first().click().catch(() => {})
  await h.waitForTimeout(400)
  await h.getByRole('menuitem', { name: '45 min', exact: true }).first().click().catch(() => {})
  await h.waitForTimeout(800)
  const lengthsNow = await lengths()
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(900)
  const lengthsBack = await lengths()
  check('…"How long each takes" gives all three 45 min at once, "Repeat" is offered too, and one ⌘Z puts each length back',
    repeatToo > 0 && lengthsNow.every((one) => one === 45) && JSON.stringify(lengthsBack) === JSON.stringify(lengthsWere), JSON.stringify({ repeatToo, lengthsWere, lengthsNow, lengthsBack }))
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  }
  {
  // An everyday user ticks a task off by its menu, then right-clicks it, done: no group of one line under a name, and no
  // line that opens a list of one (the owner, 17 Dec: a done task's "Move to…" held only "Move to project…", its "Do"
  // only "Not done").
  await h.evaluate(() => document.activeElement?.blur?.())
  // The three picked above let go first, as a person presses Esc: the menu is then the one task's.
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  await h.locator('[role=menu]').first().waitFor({ state: 'detached', timeout: 3000 }).catch(() => {})
  // One that does not repeat: a repeating one ticked off moves on to its next day instead.
  const plain = new Set((await s.v('tasks')).filter((t) => t.status === 'open' && !t.recurrence && !t.stepOf).map((t) => t.id))
  const ticked = (await h.locator('[data-task-row]:not([data-set-aside]):not([data-subtask-of]):not([data-done-today]) button[data-row][data-id]').evaluateAll((all) => all.map((one) => one.dataset.id))).find((id) => plain.has(id)) ?? null
  const open = h.locator(`[data-task-row] button[data-row][data-id="${ticked}"]`).first()
  await open.click({ button: 'right', position: { x: 60, y: 10 } }).catch(() => {})
  await h.getByRole('menuitem', { name: /^Mark it done/ }).first().click().catch(() => {}); await h.waitForTimeout(900)
  await h.locator(`[data-task-row][data-done-today] button[data-row][data-id="${ticked}"]`).first().click({ button: 'right', position: { x: 60, y: 10 } }).catch(() => {})
  await h.waitForSelector('[role=menu] [role=menuitem]', { timeout: 5000 }).catch(() => {}); await h.waitForTimeout(200)
  const shape = await h.evaluate(() => {
    const menu = document.querySelector('[role=menu]')
    const rows = (inside) => [...inside.querySelectorAll('[role=menuitem], [role=group][aria-label]:not([data-menu-group])')].filter((one) => one.closest('[role=menu]') === menu).length
    return {
      lines: menu ? [...menu.querySelectorAll('[role=menuitem]')].map((one) => (one.querySelector('[data-menu-hint]')?.previousSibling?.textContent ?? one.textContent).trim()) : [],
      named: menu ? [...menu.querySelectorAll('[data-menu-group]')].filter((one) => one.querySelector(':scope > [data-menu-island-label]')?.getClientRects().length).map((one) => ({ name: one.dataset.menuGroup, rows: rows(one) })) : [],
      subs: menu ? [...menu.querySelectorAll('[data-slot=context-menu-sub-trigger]')].map((one) => one.textContent.trim()) : []
    }
  })
  // Each line that opens more, pointed at: what it opens holds two lines or more.
  const lonely = []
  for (const name of shape.subs.slice(0, 8)) {
    await h.locator('[role=menu] [data-slot=context-menu-sub-trigger]', { hasText: name }).first().hover().catch(() => {}); await h.waitForTimeout(350)
    const inside = await h.evaluate(() => { const sub = [...document.querySelectorAll('[data-slot=context-menu-sub-content]')].at(-1); return sub ? sub.querySelectorAll('[role=menuitem], [role=menuitemradio], [data-slot=context-menu-sub-trigger]').length : -1 })
    if (inside >= 0 && inside < 2) lonely.push(`${name}: ${inside}`)
  }
  check('a done task, right-clicked: "Not done" there, no named group of one line, no line opening a list of one',
    !!ticked && shape.lines.some((one) => /^Not done/.test(one)) && shape.named.every((one) => one.rows > 1) && !lonely.length, JSON.stringify({ ticked, shape, lonely }))
  await h.keyboard.press('Escape'); await h.waitForTimeout(150); await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  }
  // The carried-over card: "Pick a date" opens a small calendar in place, the task stays shut; "Tomorrow" in it moves it.
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(900)
  const card = h.locator('[data-task-ask="carried"]').first()
  // A seed made today has nothing carried over yet (qa/make-seed.mjs): said, not failed.
  if (!(await card.count())) { console.log('SKIP the carried-over card: no task in this seed has been carried over twice'); throw Object.assign(new Error('skip'), { skip: true }) }
  const id = await card.evaluate((el) => el.closest('[data-task-row]')?.getAttribute('data-id'))
  await card.getByText('Another day…').click(); await h.waitForTimeout(500)
  const placed = await h.evaluate(() => ({ calendar: !!document.querySelector('[data-radix-popper-content-wrapper] [role="grid"], [data-radix-popper-content-wrapper] table'), opened: !!document.querySelector('[data-open][data-task-row], [data-close-beside]') }))
  check('"Another day…" opens a calendar in place, not the whole task', placed.calendar && !placed.opened, JSON.stringify(placed))
  await h.locator('[data-radix-popper-content-wrapper]').getByText('Tomorrow', { exact: true }).first().click(); await h.waitForTimeout(800)
  const due = (await s.v('tasks')).find((t) => t.id === id)?.dueAt
  const tomorrow = await h.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toDateString() })
  check('…and "Tomorrow" there moves the task to tomorrow', !!due && new Date(due).toDateString() === tomorrow, JSON.stringify({ due, tomorrow }))
  // "Do it today": its day stays, the count starts again, and the card goes.
  const next = h.locator('[data-task-ask="carried"]').first()
  if (await next.count()) {
    const other = await next.evaluate((el) => el.closest('[data-task-row]')?.getAttribute('data-id'))
    const before = (await s.v('tasks')).find((t) => t.id === other)
    await next.getByRole('button', { name: 'Do it today', exact: true }).click(); await h.waitForTimeout(800)
    const after = (await s.v('tasks')).find((t) => t.id === other)
    check('"Do it today" keeps its day and lets the card go', after?.dueAt === before?.dueAt && !(await h.locator(`[data-task-row][data-id="${other}"] [data-task-ask="carried"]`).count()), JSON.stringify({ before: before?.dueAt, after: after?.dueAt, rolled: after?.rollovers }))
  }
  if (process.env.QA_SHOTS) { await s.look?.('dark'); await h.waitForTimeout(400); await h.screenshot({ path: `${process.env.QA_SHOTS}/today-dark.png` }) }
  await s.look?.('light')

  // A project opened from the Projects tab says how many are to go once: its line said "4 to go" and the head under
  // its name "4 open" (13 Dec frames). Then its Board: the same words for the same count.
  await h.getByRole('tab', { name: 'Projects' }).first().click(); await h.waitForTimeout(900)
  await h.locator('[data-projects-page]').getByText('Mars base', { exact: true }).first().click(); await h.waitForTimeout(1200)
  const counted = async () => h.evaluate(() => ({ line: document.querySelector('[data-list-count]')?.textContent?.trim() ?? '', head: document.querySelector('[data-project-said]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '' }))
  const listSaid = await counted()
  // Its row in the sidebar and in Projects count what its page counts: they counted light subtasks too, 3 over "1 to go".
  const besides = await h.evaluate(() => [...document.querySelectorAll('[data-project-row]')].find((one) => one.textContent?.includes('Mars base'))?.textContent?.match(/\d+(?=\D*$)/)?.[0] ?? '')
  check("a project's number in the sidebar is its page's own", !!besides && listSaid.line.startsWith(`${besides} to go`), JSON.stringify({ besides, listSaid }))
  await h.getByRole('tab', { name: 'Board', exact: true }).first().click().catch(() => {}); await h.waitForTimeout(1000)
  const boardSaid = await counted()
  check('a project says its tasks to go once, in the same words on its List and its Board', /\d+ to go/.test(listSaid.line) && listSaid.line === boardSaid.line && ![listSaid.head, boardSaid.head].some((one) => /\d+ (open|to go)/.test(one)), JSON.stringify({ listSaid, boardSaid }))
  await h.getByRole('tab', { name: 'List', exact: true }).first().click().catch(() => {}); await h.waitForTimeout(600)

  // An everyday user's project with a few weeks behind it: Done split into This week and Last week, and a task with its
  // subtasks open. The bar's fold-all folds every part, not only subtasks (the owner, 18 Dec: "should also fold the date
  // sections"); pressed again, every part opens. The weeks gone by stand in for time passing: no screen can backdate a tick.
  {
  // “Water the potatoes” was ticked today; a task typed into the project, a week ago. The example's Mars base has no
  // other task of its own to tick (the oxygenator plan was made a subtask above, and a subtask's tick stands under its
  // task, never in a week of Done), so the walk types one in, as a person would, and only its tick's day is set back.
  await h.locator('form.list-box input').first().click()
  // Who is a person is the Mac's own reader's word, never two capitals in a row (the owner, 20 Dec: "+ Proven Method"
  // and "+ Digital Life" offered as people, "i dont want the app guessing names"): a real name beside a title is offered alone.
  await h.keyboard.type('Read Proven Method with Mrs Hudson tonight'); await h.waitForTimeout(700)
  const offered = await h.evaluate(() => [...document.querySelectorAll('form.list-box [data-name-offer]')].map((one) => one.getAttribute('data-name-offer')))
  check('a task being typed offers the person the Mac finds in it, never a title\'s capitals ("Proven Method")', JSON.stringify(offered) === '["Mrs Hudson"]', JSON.stringify(offered))
  await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await h.waitForTimeout(200)
  await h.keyboard.type('Seal the airlock gasket'); await h.keyboard.press('Enter'); await h.waitForTimeout(1200)
  const oxygen = (await s.v('tasks')).find((t) => t.title.startsWith('Seal the airlock gasket'))
  const weekAgo = await h.evaluate(() => new Date(Date.now() - 7 * 864e5).toISOString())
  if (oxygen) await s.v('task:save', oxygen.id, { status: 'done', completedAt: weekAgo })
  await h.waitForTimeout(900)
  await h.locator('[data-done-fold]').first().click(); await h.waitForTimeout(700)
  // Last week starts folded (only the latest part is open): opened by hand, so both weeks are open before the press.
  await h.locator('[data-done-part="week1"] button').first().click().catch(() => {}); await h.waitForTimeout(600)
  const parts = () => h.evaluate(() => [...document.querySelectorAll('[data-done-part] button')].map((one) => ({ part: one.closest('[data-done-part]').dataset.donePart, open: one.getAttribute('aria-expanded') === 'true' })))
  const doneRows = () => h.locator('[data-task-row][data-done-today]').count()
  const before = { parts: await parts(), rows: await doneRows(), fold: await h.locator('[data-fold-all]').getAttribute('data-fold-all'), label: await h.locator('[data-fold-all]').getAttribute('aria-label') }
  // Each week counts the rows under it: "This week 2" stood over one, the other a subtask struck under its open task above
  // (22 Dec), and the project's head and board count the same way.
  const weeks = await h.evaluate(() => ({ says: [...document.querySelectorAll('[data-done-part] button [data-roll]')].map((one) => Number(one.getAttribute('aria-label'))), rows: document.querySelectorAll('[data-task-row][data-done-today]:not([data-subtask-of])').length, head: Number(document.querySelector('[data-project-head]')?.innerText.match(/(\d+) done this week/)?.[1]) }))
  check('a project’s Done counts the rows it shows, and its head says this week’s the same', weeks.says.length === 2 && weeks.says[0] + weeks.says[1] === weeks.rows && weeks.head === weeks.says[0], JSON.stringify(weeks))
  await h.locator('[data-fold-all]').click(); await h.waitForTimeout(900)
  const shut = { parts: await parts(), rows: await doneRows(), kids: await h.locator('[data-task-row][data-subtask-of]').count(), fold: await h.locator('[data-fold-all]').getAttribute('data-fold-all') }
  await h.locator('[data-fold-all]').click(); await h.waitForTimeout(900)
  const opened = { parts: await parts(), rows: await doneRows(), fold: await h.locator('[data-fold-all]').getAttribute('data-fold-all') }
  check('a project\'s fold-all, pressed: every week of Done folds to its heading, its rows gone, and the subtasks with them; it says “Fold all”, not subtasks only',
    before.parts.length >= 2 && before.parts.every((one) => one.open) && before.rows >= 2 && before.fold === 'fold' && before.label === 'Fold all'
      && shut.parts.length === before.parts.length && shut.parts.every((one) => !one.open) && shut.rows === 0 && shut.kids === 0 && shut.fold === 'unfold', JSON.stringify({ before, shut }))
  check('…pressed again: every week of Done opens, its rows back', opened.parts.length === before.parts.length && opened.parts.every((one) => one.open) && opened.rows >= before.rows && opened.fold === 'fold', JSON.stringify(opened))

  // One more task typed into the project, open as it goes away: every other one here is done or in Maybe by now.
  await h.locator('form.list-box input').first().click()
  await h.keyboard.type('Count the spare suits tomorrow'); await h.keyboard.press('Enter'); await h.waitForTimeout(1200)
  // On its board a card ticked leaves its lane as a row leaves the list, and ⌘Z puts it back.
  await h.keyboard.type('Patch the greenhouse'); await h.keyboard.press('Enter'); await h.waitForTimeout(1000); await h.keyboard.press('Escape')
  await h.locator('[data-project-look="board"]').first().click(); await h.waitForTimeout(1200)
  const patch = h.locator('[data-board-card]').filter({ hasText: 'Patch the greenhouse' }).first()
  const cardLeft = await leaving('[data-board-card]', ['Patch the greenhouse'], () => patch.locator('[data-task-tick]').first().click({ timeout: 4000 }).catch(() => null))
  const patched = (await s.v('tasks')).find((t) => t.title === 'Patch the greenhouse')?.status
  check('a card ticked on a project\'s board shuts over several frames, never gone in one', shutsSoftly(cardLeft) && patched === 'done', JSON.stringify({ cardLeft, patched }))
  await h.locator('[data-project-look="list"]').first().click(); await h.waitForTimeout(900)

  // A subtask put in Maybe, its project archived and brought back from Projects' “Archived” (the owner, 18 Dec: "maybe
  // says 3 but when i click and collapse, nothing shows. context: ive unarchived this project"): Maybe's count is the
  // rows it opens to, and Done still stands under it.
  // The shape the owner's "dev" had (18 Dec: "so when we start over subtasks lose their parents?"): a task in Maybe with
  // one subtask in Maybe and one not.
  const all = await s.v('tasks')
  const crop = all.find((t) => /second potato crop/i.test(t.title))
  const step = all.find((t) => t.stepOf === crop?.id && /seed potatoes/i.test(t.title))
  const other = all.find((t) => t.stepOf === crop?.id && /water reclaimer/i.test(t.title))
  const heldAt = await h.evaluate(() => new Date().toISOString())
  if (crop && step) (await s.v('task:hold', crop.id, heldAt), await s.v('task:hold', step.id, heldAt))
  await h.getByRole('tab', { name: 'Projects' }).first().click(); await h.waitForTimeout(900)
  await h.locator('[data-projects-page]').getByText('Mars base', { exact: true }).first().click({ button: 'right' }); await h.waitForTimeout(500)
  // Its open tasks go with it everywhere, not only from Tasks' lists: they still rang and stood on the Calendar and Home (22 Dec).
  const marsId = (await s.v('projects')).find((one) => one.name === 'Mars base')?.id
  const openIn = async () => (await s.v('tasks')).filter((one) => one.projectId === marsId && one.status === 'open' && !one.light).map((one) => one.id).sort()
  const openWas = await openIn()
  await h.getByRole('menuitem', { name: /^Archive project/ }).first().click(); await h.waitForTimeout(900)
  const openAway = await openIn()
  await h.locator('[data-projects-archived]').click(); await h.waitForTimeout(700)
  await h.locator('[data-projects-page]').getByText('Mars base', { exact: true }).first().click({ button: 'right' }); await h.waitForTimeout(500)
  check('an archived project’s menu offers to bring it back, and never to take it off the sidebar it already left',
    await h.getByRole('menuitem', { name: /^Bring back from the archive/ }).count() === 1 && await h.getByRole('menuitem', { name: /the sidebar/ }).count() === 0)
  await h.getByRole('menuitem', { name: /^Bring back from the archive/ }).first().click(); await h.waitForTimeout(900)
  const openBack = await openIn()
  check('an archived project’s open tasks leave the Calendar, Home and every reminder with it, and come back with it, those in Maybe still there',
    openWas.length > 0 && openAway.length === 0 && openBack.join() === openWas.join(), JSON.stringify({ was: openWas.length, away: openAway.length, back: openBack.length }))
  await h.locator('[data-projects-page]').getByText('Mars base', { exact: true }).first().click(); await h.waitForTimeout(1200)
  await h.locator('[data-on-hold]').first().click(); await h.waitForTimeout(800)
  const maybe = await h.evaluate((parent) => ({
    said: Number(document.querySelector('[data-on-hold]')?.textContent?.match(/Maybe\s*(\d+)/)?.[1] ?? -1),
    rows: new Set([...document.querySelectorAll('[data-task-row][data-set-aside]:not([data-subtask-of])')].map((one) => one.dataset.id)).size,
    under: [...document.querySelectorAll(`[data-task-row][data-subtask-of="${parent}"]`)].map((one) => one.dataset.id),
    done: !!document.querySelector('[data-done-fold]')
  }), crop?.id)
  check('a project brought back from the archive: “Maybe” opens to as many rows as it counts, its task in Maybe with both subtasks under it (the one in Maybe and the one not), and Done still under it',
    !!step && !!other && maybe.said >= 1 && maybe.rows === maybe.said && maybe.under.includes(step.id) && maybe.under.includes(other.id) && maybe.done, JSON.stringify({ ...maybe, step: step?.id, other: other?.id }))
  // Its page lists both too: it listed none (the owner's "hyperbolic chamber").
  await h.locator(`[data-task-row][data-id="${crop?.id}"] [data-title]`).first().click(); await h.waitForTimeout(1200)
  const listed = await h.evaluate(() => [...document.querySelectorAll('[data-subtask-row]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()))
  check('a task in Maybe: its page lists every subtask, the one in Maybe and the one not', listed.some((one) => /seed potatoes/i.test(one)) && listed.some((one) => /water reclaimer/i.test(one)), JSON.stringify(listed))
  // Its row counts what stands under it: the row said 1/2 over three subtasks, and its page 1/3 (22 Dec).
  const says = await h.evaluate((id) => [document.querySelector(`[data-task-row][data-id="${id}"]`), [...document.querySelectorAll('h3')].find((one) => /^Subtasks/.test(one.textContent))].map((one) => one?.textContent.match(/\d+\/\d+/)?.[0]), crop?.id)
  check('…and its row counts the same subtasks as its page', !!says[0] && says[0] === says[1] && says[0].endsWith(`/${listed.length}`), JSON.stringify({ says, listed: listed.length }))
  // The project beside it keeps its name, and its two buttons whole: in that narrow column they took the name's whole
  // room, and “New sub-project” was cut at the column's edge (22 Dec).
  const headIs = await h.evaluate(() => {
    const head = document.querySelector('[data-project-head]')?.getBoundingClientRect(), name = document.querySelector('[data-project-title] button')
    return head && name && { room: Math.round(name.getBoundingClientRect().width), needs: name.scrollWidth, past: [...document.querySelectorAll('[data-project-adds] button')].map((one) => Math.round(one.getBoundingClientRect().right - head.right)) }
  })
  check('…and the project beside it keeps its whole name, its two buttons inside the column', !!headIs && headIs.room >= 60 && headIs.needs <= headIs.room + 1 && headIs.past.length === 2 && headIs.past.every((one) => one <= 8), JSON.stringify(headIs))
  await h.keyboard.press('Escape'); await h.waitForTimeout(1500)
  // Standing still, the list settles: nothing drawn again, the Done head never comes and goes (the owner's recording of
  // "dev", 18 Dec: Done, its month and the ↓ blinked every second with the pointer still).
  const still = await h.evaluate(() => new Promise((done) => {
    const box = document.querySelector('[data-task-list]')
    let changes = 0
    const seen = []
    const watch = new MutationObserver((list) => (changes += list.length))
    if (box) watch.observe(box, { childList: true, subtree: true })
    const tick = setInterval(() => seen.push(!!document.querySelector('[data-done-fold]')?.getBoundingClientRect().height), 100)
    setTimeout(() => (clearInterval(tick), watch.disconnect(), done({ changes, gone: seen.filter((one) => !one).length })), 2000)
  }))
  check('a project with Maybe and Done, standing still for 2 s: the list draws nothing again and Done stays put', still.changes === 0 && still.gone === 0, JSON.stringify(still))
  // The same list where it only just fits the window, its end half a row above the foot and then half a row below it
  // (the owner's "dev" just fit, and blinked). The page decides it fits from where its last row ends: read down to the
  // last row drawn, a list whose end was not drawn was held still, its Done out of reach, then let scroll as Done was
  // drawn, then held again. Standing still 2 s at each size: the page is held or scrolls, never both by turns; nothing in
  // the list is drawn again; Done never goes; and held still, the whole list (rows not drawn included) ends above the foot.
  const edge = async () => h.evaluate(() => {
    const list = document.querySelector('[data-task-list]')
    const box = list?.closest('[data-page-scroll]')
    const vlist = list?.querySelector('[data-vlist]')
    if (!box || !vlist) return null
    // Where rows can be seen in the page's box: not under what floats on its foot (ui.tsx shownHeight).
    const rect = box.getBoundingClientRect()
    const root = document.documentElement
    const rem = parseFloat(getComputedStyle(root).fontSize) || 16
    const keep = root.matches('[data-new-float], [data-collect-on]') ? parseFloat(getComputedStyle(root).getPropertyValue('--mf-new-room')) || 3.5 * rem : 2.5 * rem
    let foot = rect.bottom - keep
    for (const float of document.querySelectorAll('[data-float-switch]')) {
      const over = float.getBoundingClientRect()
      if (over.height && over.top < rect.bottom && over.bottom > rect.top && over.left < rect.right && over.right > rect.left) foot = Math.min(foot, over.top - 8)
    }
    const row = list.querySelector('[data-task-row]')?.getBoundingClientRect().height ?? 48
    // The list's end as the page has it at the top: its padding is the rows it has not drawn.
    return { end: vlist.getBoundingClientRect().bottom + box.scrollTop, foot, row, held: box.style.overflowY === 'hidden' }
  })
  const near = []
  const at = await edge()
  for (const by of [0.5, -0.5]) {
    if (!at) break
    // The window made taller or shorter by what puts the list's end `by` rows above the foot.
    const tall = Math.round(Math.min(1400, Math.max(560, 900 + (at.end - at.foot) + by * at.row)))
    await s.size(1300, tall); await h.waitForTimeout(1500)
    const stood = await h.evaluate(() => new Promise((done) => {
      const list = document.querySelector('[data-task-list]')
      const box = list?.closest('[data-page-scroll]')
      let changes = 0
      let flips = 0
      let held = box?.style.overflowY === 'hidden'
      const seen = []
      const watch = new MutationObserver((all) => (changes += all.length))
      if (list) watch.observe(list, { childList: true, subtree: true })
      const turned = new MutationObserver(() => { const now = box.style.overflowY === 'hidden'; if (now !== held) (flips += 1, held = now) })
      if (box) turned.observe(box, { attributes: true, attributeFilter: ['style'] })
      const tick = setInterval(() => seen.push(!!document.querySelector('[data-done-fold]')?.getBoundingClientRect().height), 100)
      setTimeout(() => (clearInterval(tick), watch.disconnect(), turned.disconnect(), done({ changes, flips, gone: seen.filter((one) => !one).length })), 2000)
    }))
    const now = await edge()
    near.push({ by, tall, ...stood, held: now?.held, end: now && Math.round(now.end), foot: now && Math.round(now.foot) })
  }
  await s.size(1300, 900); await h.waitForTimeout(900)
  check('a project list ending within a row of the window\'s foot, standing still 2 s: held still or scrolling, never by turns; nothing drawn again; Done stays; held, its whole list ends above the foot',
    near.length === 2 && near.every((one) => one.flips === 0 && one.changes === 0 && one.gone === 0 && (!one.held || one.end <= one.foot + 1)), JSON.stringify(near))
  // One Maybe count: the project's own line ("N in Maybe") counts what the list's "Maybe N" heading does, a subtask under
  // its task in neither (the owner, 18 Dec: "12 in Maybe" over "Maybe 8").
  const mars = (await s.v('projects')).find((one) => one.name === 'Mars base')
  check('a project’s Maybe count is the same on its own line as on its list', !!mars && mars.maybe === maybe.said, JSON.stringify({ project: mars?.maybe, list: maybe.said }))
  // A double-click on a two-line name in the narrow list beside a task's page renames it in place and opens nothing: the
  // first click opened the task, and the field was one line scrolled to its end in a loud box (the owner, 18 Dec: "if i
  // double click on title, it opens the task instead of just allowing me to rename").
  if (other && crop) {
    // Its own name, "Rig the water reclaimer to drip", stands on two lines in this pane, whole, as the owner's two-line
    // name did in theirs. A longer one is cut at two lines here ("…"), and the field, showing all of it, then needs more:
    // the walk once lengthened it to 77 letters and read the six lines it took as the row growing.
    await h.locator(`[data-task-row][data-id="${crop.id}"] [data-title]`).first().click(); await h.waitForTimeout(1200)
    const name = h.locator(`[data-task-row][data-id="${other.id}"] [data-title]`).first()
    const before = await name.evaluate((el) => ({ lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)), cut: el.scrollHeight > el.clientHeight + 1, row: el.closest('[data-task-row]').getBoundingClientRect().height }))
    await name.dblclick(); await h.waitForTimeout(900)
    const after = await h.evaluate((id) => {
      const field = document.querySelector(`[data-task-rename="${id}"]`)
      return {
        open: document.querySelector('[data-task-row][data-open]')?.dataset.id ?? null,
        whole: !!field && field.value.startsWith('Rig the water') && field.scrollHeight <= field.clientHeight + 1 && field.scrollLeft === 0,
        lines: field ? Math.round(field.getBoundingClientRect().height / parseFloat(getComputedStyle(field).lineHeight)) : 0,
        row: field?.closest('[data-task-row]')?.getBoundingClientRect().height ?? 0,
        picked: field ? field.selectionEnd - field.selectionStart === field.value.length : false
      }
    }, other.id)
    await h.keyboard.press('Escape'); await h.waitForTimeout(500)
    // Every name in that narrow list is whole, over as many lines as it needs: "Cut the seed potatoes into…" (22 Dec).
    const cutNames = await h.locator('[data-task-row] [data-title]').evaluateAll((all) => all.filter((one) => one.scrollHeight > one.clientHeight + 1).map((one) => one.textContent))
    check('beside a task’s page, no name in the list is cut', cutNames.length === 0, JSON.stringify(cutNames))
    check('a double-click on a two-line name beside a task’s page: no other page opens, the name is a field on the same lines, all of it seen and picked, the row the same height',
      after.open === crop.id && after.whole && after.picked && after.lines === before.lines && before.lines >= 2 && !before.cut && Math.abs(after.row - before.row) <= 2, JSON.stringify({ before, ...after, crop: crop.id }))
    // Renamed with a #tag, a day and a priority in the words: each lit as it is typed, as the add line and quick capture
    // light it (the owner, 20 Dec, of "… #book" typed in a row: "why no tag detection?"), and kept as what it is.
    await name.dblclick(); await h.waitForTimeout(700)
    await h.keyboard.type('Rig the drip line #garden friday !!'); await h.waitForTimeout(500)
    const litNow = await h.evaluate((id) => [...(document.querySelector(`[data-task-rename="${id}"]`)?.closest('[data-task-rename-box]')?.querySelectorAll('[data-mirror] mark') ?? [])].map((one) => one.textContent), other.id)
    await h.keyboard.press('Enter'); await h.waitForTimeout(900)
    const renamedTo = (await s.v('tasks')).find((t) => t.id === other.id)
    await h.keyboard.press('Meta+z'); await h.waitForTimeout(900)
    const nameBack = (await s.v('tasks')).find((t) => t.id === other.id)
    check('a name typed over in its row lights its #tag, day and priority, and keeps them as the tag, day and priority; ⌘Z puts the old name back',
      ['#garden', 'friday', '!!'].every((one) => litNow.includes(one)) && /^Rig the drip line #garden$/.test(renamedTo?.title ?? '') && !!renamedTo.dueAt && renamedTo.priority > 0 && nameBack?.title === other.title, JSON.stringify({ litNow, title: renamedTo?.title, due: renamedTo?.dueAt, priority: renamedTo?.priority, back: nameBack?.title, was: other.title }))
  }
  }

  // Projects' list as the owner keeps it (18 Dec): ⌘A right after opening it, nothing clicked, picks every project;
  // Esc lets them go. Its keys answered only while a row had the focus: "i selected all, and then cliciked esc, nothing
  // happens", "cmd+a does not work here, even though it does for notes". And a project whose tasks all went to the Bin
  // says so, never "Nothing yet": "these projects are not honestly empty".
  {
    const garden = await s.v('projects:make', 'Herb garden', null)
    const kick = (await s.v('tasks')).find((t) => /Plan the kick/i.test(t.title))
    if (kick) (await s.v('projects:file', [kick.id], garden), await s.v('task:save', kick.id, { status: 'dropped' }))
    await h.getByRole('tab', { name: 'Projects' }).first().click(); await h.waitForTimeout(1200)
    const rowsOf = () => h.evaluate(() => [...document.querySelectorAll('[data-projects-page] [data-projects-tree]:not([data-archived]) [data-project-row]')].map((one) => ({ id: one.dataset.projectRow, picked: !!one.closest('[data-folder-picked]') || one.hasAttribute('data-folder-picked') || one.getAttribute('aria-selected') === 'true', said: one.textContent.replace(/\s+/g, ' ').trim() })))
    await h.keyboard.press('Meta+a'); await h.waitForTimeout(600)
    const all = await rowsOf()
    await h.keyboard.press('Escape'); await h.waitForTimeout(600)
    const gone = await rowsOf()
    check('Projects: ⌘A with nothing clicked picks every project, and Esc lets every one go', all.length >= 2 && all.every((one) => one.picked) && gone.every((one) => !one.picked), JSON.stringify({ all: all.map((one) => one.picked), gone: gone.map((one) => one.picked) }))
    const said = all.find((one) => one.id === garden)?.said ?? ''
    check('a project whose only task is in the Bin says “1 in the Bin”, not “Nothing yet”', /1 in the Bin/.test(said) && !/Nothing yet/.test(said), said)
    // That project's ⋯ offers nothing that would do nothing there (the owner, 18 Dec: "why show me an eisenhower option
    // that does not work"): no matrix on a project's page, and with no open task, no “I have 15 min” nor “Move every open
    // task to Maybe”.
    await h.locator('[data-projects-page]').getByText('Herb garden', { exact: true }).first().click(); await h.waitForTimeout(1200)
    await h.getByRole('button', { name: 'More', exact: true }).first().click(); await h.waitForTimeout(500)
    const lines = await h.evaluate(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()))
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    check('a project with no open task: its ⋯ offers no Eisenhower matrix, no “I have 15 min”, no “Move every open task to Maybe”', lines.length > 0 && !lines.some((one) => /Eisenhower|I have 15 min|Move every open task/.test(one)), JSON.stringify(lines))
  }

  // Maybe on Later, where the subtask put in Maybe above waits too (the owner, 18 Dec: "same maybe bug here"), and a task
  // typed on Upcoming with no day: it stands there, under tomorrow, never off in Later ("fix").
  {
    const maybeHere = () => h.evaluate(() => ({
      said: Number(document.querySelector('[data-on-hold]')?.textContent?.match(/Maybe\s*(\d+)/)?.[1] ?? -1),
      rows: new Set([...document.querySelectorAll('[data-task-row][data-set-aside]:not([data-subtask-of])')].map((one) => one.dataset.id)).size
    }))
    await h.getByRole('tab', { name: 'Later' }).first().click(); await h.waitForTimeout(1200)
    if ((await h.locator('[data-on-hold]').first().getAttribute('aria-expanded')) !== 'true') await h.locator('[data-on-hold]').first().click()
    await h.waitForTimeout(800)
    const later = await maybeHere()
    check('Later: “Maybe” opens to as many rows as it counts', later.said >= 1 && later.rows === later.said, JSON.stringify(later))
    await h.getByRole('tab', { name: 'Upcoming' }).first().click(); await h.waitForTimeout(1200)
    await h.locator('form.list-box input').first().click()
    await h.keyboard.type('Oil the airlock hinges'); await h.keyboard.press('Enter'); await h.waitForTimeout(1500)
    const oil = (await s.v('tasks')).find((t) => t.title === 'Oil the airlock hinges')
    const tomorrow = await h.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toDateString() })
    const onPage = oil ? await h.locator(`[data-task-row][data-id="${oil.id}"]`).count() : 0
    const told = await h.evaluate(() => document.body.innerText.includes('Added for tomorrow'))
    check('Upcoming: a task typed with no day gets tomorrow and stands on Upcoming, said “Added for tomorrow”', !!oil?.dueAt && new Date(oil.dueAt).toDateString() === tomorrow && onPage > 0 && told, JSON.stringify({ due: oil?.dueAt, onPage, told }))
    // The strip of four weeks over the list, wide and then in the narrow list beside an open task: no two day numbers
    // touch, today's line starts under its number, and each week's name is whole ("21" ran into "22", the line went
    // through the "22", and three weeks read "Week o...": 22 Dec pictures).
    const weeksStrip = () => h.evaluate(() => {
      const strip = document.querySelector('[data-span-strip="weeks"]')
      if (!strip) return null
      const words = (one) => { const range = document.createRange(); range.selectNodeContents(one); return range.getBoundingClientRect() }
      const days = [...strip.querySelectorAll('[data-span-day]')].filter((one) => getComputedStyle(one).visibility === 'visible').map(words)
      const line = strip.querySelector('[data-span-today]')?.getBoundingClientRect()
      const names = [...strip.querySelectorAll('.truncate.pl-1\\.5')]
      return { wide: Math.round(strip.getBoundingClientRect().width), numbers: days.length, touching: days.filter((one, i) => i && one.left < days[i - 1].right + 1).length, line: line ? Math.round(line.top - Math.max(...days.map((one) => one.bottom))) : null, names: names.map((one) => one.innerText), cut: names.filter((one) => one.scrollWidth > one.clientWidth).length }
    })
    const strips = [await weeksStrip()]
    await h.locator(`[data-task-row][data-id="${oil?.id}"] [data-task-title]`).first().click(); await h.waitForTimeout(900)
    strips.push(await weeksStrip())
    await h.keyboard.press('Escape'); await h.waitForTimeout(700)
    check('Upcoming: the strip of weeks reads clean wide and narrow: no day number touches the next, today\'s line starts under its number, every week named whole',
      strips.every((one) => one && one.numbers > 0 && !one.touching && one.line >= -2 && one.names.length === 4 && !one.cut) && strips[1].wide < strips[0].wide, JSON.stringify(strips))

    // A day from the row itself (the owner, 18 Dec: "we need a date short cut instead of context menu to find it"): a
    // task with no day, pointed at, shows “+ date” beside “+ time”; Tomorrow there gives it tomorrow, all day, said with no
    // hour. Then “Pick a date…” from its menu: the picker stands by its row, and the row is held lit while it is open
    // ("no visual indication as to what the task is").
    await h.getByRole('tab', { name: 'Later' }).first().click(); await h.waitForTimeout(1000)
    await h.locator('form.list-box input').first().click()
    await h.keyboard.type('Sand the rover seats'); await h.keyboard.press('Enter'); await h.waitForTimeout(1500)
    const sand = (await s.v('tasks')).find((t) => t.title === 'Sand the rover seats')
    const sandRow = h.locator(`[data-task-row][data-id="${sand?.id}"]`).first()
    await sandRow.hover(); await h.waitForTimeout(300)
    const ghosts = await sandRow.evaluate((row) => [...row.querySelectorAll('[data-date-ghost], [data-length-ghost]')].map((one) => ({ what: one.hasAttribute('data-date-ghost') ? 'date' : 'time', seen: getComputedStyle(one).opacity === '1', x: Math.round(one.getBoundingClientRect().left) })))
    await sandRow.locator('[data-date-ghost]').click(); await h.waitForTimeout(500)
    const litWhileOpen = await sandRow.evaluate((row) => getComputedStyle(row).backgroundColor !== 'rgba(0, 0, 0, 0)')
    await h.getByRole('button', { name: 'Tomorrow', exact: true }).first().click(); await h.waitForTimeout(1000)
    const dated = (await s.v('tasks')).find((t) => t.id === sand?.id)
    const notice = await h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' | '))
    check('a dateless task shows “+ date” before “+ time” on pointing; Tomorrow there gives it tomorrow, all day, the row lit while the picker was open, the notice with no hour',
      ghosts.length === 2 && ghosts.every((one) => one.seen) && ghosts[0].what === 'date' && ghosts[0].x < ghosts[1].x && litWhileOpen
        && !!dated?.dueAt && new Date(dated.dueAt).toDateString() === tomorrow && dated.allDay === 1 && /Moved to/.test(notice) && !/\d:\d\d/.test(notice.split('|').at(-1)),
      JSON.stringify({ ghosts, litWhileOpen, due: dated?.dueAt, allDay: dated?.allDay, notice }))
    // Given tomorrow, it has left Later (the walk waited 8 s for a row that had gone): on Upcoming, where it now stands.
    await h.getByRole('tab', { name: 'Upcoming' }).first().click(); await h.waitForTimeout(1200)
    await sandRow.locator('[data-title]').click({ button: 'right' }); await h.waitForTimeout(400)
    // The menu's quick picks at its top: “Pick a date…” is the last of the date row (a pick, role menuitemradio); the one
    // in the “Date” line's submenu is out of sight until that line is pointed at.
    await h.getByRole('menuitemradio', { name: 'Pick a date…' }).first().click(); await h.waitForTimeout(900)
    const placed = await h.evaluate((id) => {
      const row = document.querySelector(`[data-task-row][data-id="${id}"]`)
      const pop = [...document.querySelectorAll('[data-slot="popover-content"], [role="dialog"]')].at(-1)
      const r = row?.getBoundingClientRect(); const p = pop?.getBoundingClientRect()
      return { lit: row?.hasAttribute('data-dating') ?? false, gap: r && p ? Math.round(Math.max(0, p.top - r.bottom, r.top - p.bottom)) : -1 }
    }, sand?.id)
    await h.keyboard.press('Escape'); await h.waitForTimeout(400)
    check('“Pick a date…” from a row\'s menu: the picker stands by that row and the row is held lit', placed.lit && placed.gap >= 0 && placed.gap <= 24, JSON.stringify(placed))

    // One “New …” in every top bar (the owner, 18 Dec: "why doesn't that CTA look like 'new goal'"): Projects' and Goals'
    // the same box.
    const boxOf = (sel) => h.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return null; const st = getComputedStyle(el); return { h: Math.round(el.getBoundingClientRect().height), radius: st.borderTopLeftRadius, border: st.borderTopWidth, line: st.borderTopColor } }, sel)
    await h.getByRole('tab', { name: 'Projects' }).first().click(); await h.waitForTimeout(900)
    const newProject = await boxOf('[data-projects-new]')
    await h.getByRole('tab', { name: 'Goals' }).first().click(); await h.waitForTimeout(1200)
    const newGoal = await boxOf('[data-new-goal]')
    check('Projects\' “New project” and Goals\' “New goal” wear one box: height, corners and border alike', !!newProject && JSON.stringify(newProject) === JSON.stringify(newGoal), JSON.stringify({ newProject, newGoal }))
  }

  // The Eisenhower matrix with a task opened beside it: its boxes stack in the narrow list rather than squeeze two
  // by two until words break mid-word ("oxygenato r repair", 13 Dec frames).
  await h.keyboard.press('Meta+k'); await h.waitForTimeout(500); await h.keyboard.type('Eisenhower'); await h.waitForTimeout(700); await h.keyboard.press('Enter'); await h.waitForTimeout(1500)
  // Ticked where its subtasks are not drawn, a task is still done with them, as on Tasks (22 Dec: the matrix, a project's
  // board, quick capture and the Calendar left them open): said once, and its one Undo opens them all again.
  const van = await s.v('task:add', 'Pack the van', null, true)
  const boxesIn = [await s.v('task:light', van.id, 'Tape the boxes'), await s.v('task:light', van.id, 'Find the straps')]
  const states = async () => (await s.v('tasks')).filter((t) => t.id === van.id || boxesIn.includes(t.id)).map((t) => t.status).join(' ')
  const vanRow = h.locator('[data-matrix-list] [data-card]', { hasText: 'Pack the van' }).first()
  await vanRow.waitFor({ timeout: 4000 }).catch(() => null)
  // It leaves as a row of Tasks does: held ticked, then shut a little at a time (23 Dec: gone in one frame, here, on the
  // Calendar, on a project's board and when several were done at once).
  let left = []
  const asks = await mainAsks(async () => { left = await leaving('[data-matrix-list] [data-card]', ['Pack the van'], () => vanRow.locator('[data-task-tick]').first().click()) })
  check('a tick reads no gem and no question again, and the settings a few times, not at every ask', asks.gems === 0 && asks.questions === 0 && asks.settings <= 4, JSON.stringify(asks))
  const finds = await mainAsks(() => s.v('gems'))
  check('each gem’s card is found by its note, never by reading every card in the book', finds.plan?.length > 0 && finds.plan.every((one) => /nuggets_by_capture_kind/.test(one)), JSON.stringify(finds.plan))
  check('a task ticked on the matrix shuts over several frames, never gone in one', shutsSoftly(left), JSON.stringify(left))
  const doneAs = await states()
  const saidSo = await h.locator('[data-toast]').first().innerText().catch(() => '')
  await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click({ timeout: 3000 }).catch(() => null); await h.waitForTimeout(900)
  check('a task ticked on the matrix is done with its two subtasks, and one Undo opens all three', doneAs === 'done done done' && /Done, with its 2 open subtasks/.test(saidSo) && (await states()) === 'open open open', JSON.stringify({ doneAs, saidSo, after: await states() }))
  // A subtask given a priority stands on its own in the matrix, and in quick capture's lists: its row says whose it is
  // (22 Dec: "Ring the ferry office" stood there with no word of the task it was part of).
  await s.v('task:save', boxesIn[1], { priority: 1 }); await h.waitForTimeout(900)
  const strap = await h.locator('[data-matrix-list] [data-card]', { hasText: 'Find the straps' }).first().innerText({ timeout: 4000 }).catch(() => '')
  check('a subtask on its own in the matrix says whose it is: “Part of Pack the van”', /Part of Pack the van/.test(strap), JSON.stringify(strap))
  // A weekly task with a list under it: one ticked, then the task. Next week it is all to do again; Undo ticks that one as it was.
  const ferns = await s.v('task:add', 'Water the ferns every week', null, true)
  const fern = await s.v('task:light', ferns.id, 'Fill the can')
  await s.v('task:done', fern)
  const fernIs = async () => (await s.v('tasks')).find((t) => t.id === fern)?.status
  const fernWas = await fernIs()
  const fernRow = h.locator('[data-matrix-list] [data-card]', { hasText: 'Water the ferns' }).first()
  await fernRow.waitFor({ timeout: 4000 }).catch(() => null)
  await fernRow.locator('[data-task-tick]').first().click(); await h.waitForTimeout(1200)
  const fernNext = await fernIs()
  await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click({ timeout: 3000 }).catch(() => null); await h.waitForTimeout(900)
  check('a weekly task ticked comes back with its ticked subtask to do again, and Undo ticks it as it was', fernWas === 'done' && fernNext === 'open' && (await fernIs()) === 'done', JSON.stringify({ fernWas, fernNext, after: await fernIs() }))
  await h.locator('[data-matrix-list] [data-card]').first().click(); await h.waitForTimeout(1500)
  const boxes = await h.evaluate(() => [...document.querySelectorAll('[data-matrix-list]')].map((one) => Math.round(one.getBoundingClientRect().width)))
  // The card just opened, still holding the focus: one fill over the whole card, never a square over its words (22 Dec).
  const filled = await h.evaluate(() => { const row = document.activeElement?.closest('[data-card] [data-row]'); return row && { row: getComputedStyle(row).backgroundColor, card: getComputedStyle(row.closest('[data-card]')).backgroundColor } })
  check('the opened card is one shape: nothing drawn over its words alone', !filled || /, 0\)$|transparent/.test(filled.row), JSON.stringify(filled))
  check('the matrix beside an open task: every box at least 200px wide, none squeezed to a sliver', boxes.length === 4 && boxes.every((w) => w >= 200), JSON.stringify(boxes))
  // There "Hand off or batch" and its "Send it here" broke over two lines each, and a name that filled its line had an
  // empty line under it, where the unseen "+ time" had gone (22 Dec).
  const tidy = await h.evaluate(() => ({
    broken: [...document.querySelectorAll('[data-quadrant] h2 > span')].filter((one) => one.getClientRects().length && one.offsetHeight > 1.8 * parseFloat(getComputedStyle(one).fontSize) * 1.3).map((one) => one.textContent),
    gaps: [...document.querySelectorAll('[data-matrix-list] [data-task-title]')].filter((one) => one.offsetHeight > one.querySelector('[data-title]').offsetHeight + 8 && !one.querySelector('[data-length-pick]:not([data-length-pick=""])')).map((one) => one.textContent)
  }))
  check('…its boxes\' heads break no words over two lines, and no name has an empty line under it', !tidy.broken.length && !tidy.gaps.length, JSON.stringify(tidy))
  {
    // One press, one meaning, wherever a task is drawn (22 Dec: a task running to Friday was only touched for the day on
    // Tasks, and the same press on Home, the Calendar and the matrix finished it): its circle touches today, pressed again
    // it takes that back, and the task is open all the while.
    await h.keyboard.press('Escape'); await h.waitForTimeout(500)
    const side = async (name) => { await h.locator('aside [data-side-row]', { hasText: new RegExp(`^${name}`) }).first().click(); await h.waitForTimeout(1500) }
    const day = await h.evaluate(() => { const at = new Date(); return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}` })
    const named = async (title) => (await s.v('tasks')).find((t) => t.title.startsWith(title))
    const examIs = async () => { const one = await named('Revise for the astrophysics exam'); return `${one?.status}${JSON.parse(one?.touched ?? '[]').includes(day) ? ', touched' : ''}` }
    const examId = (await named('Revise for the astrophysics exam'))?.id
    // Home's “Next up” is five of the day's under “All” and twelve under “Tasks”: a person after one task presses “Tasks”.
    const homeTasks = async () => { await side('Home'); await h.locator('[role=tablist][aria-label="Show"] [role=tab]', { hasText: 'Tasks' }).first().click(); await h.waitForTimeout(900) }
    const onHome = () => h.locator('[data-page] [data-index] [data-task-title]').allInnerTexts()
    // “Tasks” there shows tasks: it opened with a shelf of books above them (22 Dec).
    const shelves = () => h.evaluate(() => ['Continue reading', 'Next up', 'Sources lately'].filter((one) => document.querySelector('[data-page="home"]')?.textContent?.includes(one)))
    const places = {
      matrix: [() => null, h.locator('[data-matrix-list] [data-card]', { hasText: 'Revise for the astrophysics exam' }).first().locator('[data-task-tick]')],
      Home: [homeTasks, h.locator('[data-page] [data-index]', { hasText: 'Revise for the astrophysics exam' }).first().locator('[data-task-tick]')],
      Calendar: [() => side('Calendar'), h.locator(`[data-cal-task-bar="${examId}"] [data-cal-tick]`).first()]
    }
    const pressed = {}
    for (const [where, [go, circle]] of Object.entries(places)) {
      await go()
      await circle.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => null)
      await circle.click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(1200)
      const once = await examIs()
      await circle.click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(1200)
      pressed[where] = [once, await examIs()]
      if (where === 'Home' && once === 'open') pressed.homeHeld = await onHome()
    }
    check('a task running over days: its circle on the matrix, Home and the Calendar touches today and never finishes it; pressed again, that is taken back',
      Object.values(places).length === 3 && Object.keys(places).every((where) => pressed[where][0] === 'open, touched' && pressed[where][1] === 'open'), JSON.stringify(pressed))
    await side('Home')
    const underAll = await shelves()
    await homeTasks()
    check('Home: “All” has the books and the sources, “Tasks” only the tasks', underAll.length === 3 && (await shelves()).join() === 'Next up', JSON.stringify({ underAll, underTasks: await shelves() }))
    // Ticked by mistake on Home and its circle pressed again: open, and nothing counted for the day (its page, Stats and
    // the week's digest read the same ticks). Only Undo took the count back before.
    const { id: chainId } = await s.v('task:add', 'Oil the bike chain !1 today 11:57pm', null, true)
    await s.v('task:light', chainId, 'Find the old rag')
    await homeTasks()
    const chain = h.locator('[data-page] [data-index]', { hasText: 'Oil the bike chain' }).first().locator('[data-task-tick]')
    const countedToday = async () => { const id = (await named('Oil the bike chain'))?.id; return (await s.v('notes:day', day)).done.some((one) => one.id === id) }
    await chain.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => null)
    await chain.click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(1600)
    const countedOnce = await countedToday() || await onHome()
    // Gone from Home once done, or struck there: opened again from “Done” at the foot of Tasks' All, by its circle, as a
    // person looks for it. The matrix turned on above goes back to the list first: its four boxes hold only open tasks.
    const placed = () => h.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-task-row]')].map((row) => [row.dataset.id, row.querySelector('[data-three]')?.dataset.three]).filter(([, n]) => n)))
    await side('Tasks'); await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(900)
    const placesToday = await placed()
    await h.getByRole('tab', { name: 'All' }).first().click(); await h.waitForTimeout(900)
    if (await h.locator('[data-matrix-list]').count()) {
      await h.getByRole('button', { name: 'More', exact: true }).first().click(); await h.waitForTimeout(500)
      await h.locator('[role="menu"] [role^="menuitem"]', { hasText: 'Eisenhower matrix' }).first().click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(900)
      await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    }
    // The first of the day's three is done by now: the other two keep the numbers they wear on Today.
    const placesAll = await placed(); const both = Object.keys(placesAll).filter((id) => placesToday[id])
    check('one of the day\'s three wears the same number on All as on Today', both.length > 1 && both.every((id) => placesAll[id] === placesToday[id]), JSON.stringify({ placesToday, placesAll }))
    for (let n = 0; n < 12 && !await h.locator('[data-done-fold]').count(); n++) { await h.mouse.move(700, 500); await h.mouse.wheel(0, 900); await h.waitForTimeout(200) }
    const doneRow = h.locator('[data-task-row][data-done-today]', { hasText: 'Oil the bike chain' }).first()
    if (!await doneRow.count()) { await h.locator('[data-done-fold][aria-expanded=false]').first().click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(700) }
    await doneRow.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => null)
    await doneRow.locator('[data-task-tick]').click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(1200)
    // Its reminder still to come (a save says what the task was told before it), and its subtask to do again with it.
    const told = (await s.v('task:save', chainId, {}))?.notifiedAt ?? null
    check('…its reminder still rings at its time, and the subtask that closed with it is to do again', told === null && (await named('Find the old rag'))?.status === 'open', JSON.stringify({ told, rag: (await named('Find the old rag'))?.status }))
    check('a task ticked by mistake, its circle pressed again: open, and no longer counted as done that day', countedOnce === true && (await named('Oil the bike chain'))?.status === 'open' && !(await countedToday()),
      JSON.stringify({ countedOnce, status: (await named('Oil the bike chain'))?.status, counted: await countedToday() }))
    // Put in Maybe from its row's menu, then Undo: a task with a time has it again (22 Dec: it came back all day), and one
    // with no day is out of Maybe again (it stayed there).
    const maybeAndBack = async (words, tab) => {
      const { id } = await s.v('task:add', words, null)
      await h.getByRole('tab', { name: tab }).first().click(); await h.waitForTimeout(1200)
      const read = async () => { const one = (await s.v('tasks')).find((t) => t.id === id); return one ? [one.dueAt, one.dueAt ? !!one.allDay : null] : 'in Maybe' }
      const was = await read()
      const row = h.locator(`[data-task-row][data-id="${id}"] [data-title]`).first()
      await row.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => null)
      await row.click({ button: 'right', timeout: 4000 }).catch(() => null); await h.waitForTimeout(400)
      await h.getByRole('menuitemradio', { name: 'Maybe' }).first().click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(1200)
      const away = await read()
      await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click({ timeout: 3000 }).catch(() => null); await h.waitForTimeout(1200)
      return { was, away, back: await read() }
    }
    const kept = [await maybeAndBack('Ring the dentist today 11:58pm', 'Today'), await maybeAndBack('Learn the banjo', 'Later')]
    check('put in Maybe and undone, a task with a time has its time again and one with no day is out of Maybe again',
      kept.every((one) => one.away === 'in Maybe' && JSON.stringify(one.back) === JSON.stringify(one.was)) && kept[0].was[1] === false, JSON.stringify(kept))
    // The other way about: one waiting in Maybe, gone to with the arrows and given a day with M, then Undo: back in Maybe, not left with no
    // day and out of it. And one with a subtask in Maybe says the same count on the matrix as on its row in Tasks.
    const { id: banjo } = await s.v('task:add', 'Restring the banjo', null)
    await s.v('task:hold', banjo, new Date().toISOString()); await h.waitForTimeout(900)
    const waits = async () => !(await s.v('tasks')).some((t) => t.id === banjo)
    if (await h.locator('[data-on-hold][aria-expanded=false]').count()) { await h.locator('[data-on-hold]').first().click(); await h.waitForTimeout(700) }
    const banjoRow = h.locator(`[data-task-row][data-id="${banjo}"]`).first()
    await banjoRow.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => null)
    for (let n = 0; n < 30 && !await banjoRow.evaluate((row) => row.hasAttribute('data-cursor')).catch(() => false); n++) { await h.keyboard.press('ArrowDown'); await h.waitForTimeout(80) }
    await h.keyboard.press('m'); await h.waitForTimeout(1200)
    const given = !(await waits())
    await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click({ timeout: 3000 }).catch(() => null); await h.waitForTimeout(1200)
    check('a task in Maybe given tomorrow with M, then Undo: it waits in Maybe again', given && await waits(), JSON.stringify({ given, back: await waits() }))
    // Ticked where it waits, then ⌘Z, its place in the list read frame by frame (the owner, 23 Dec: "why is completing a
    // task so stuttery"): it shuts once. The row stood there again, whole and unstruck, till Maybe was read back, then was
    // cut away. Undone, it opens out from nothing; it was whole in one frame, and the rows under it jumped down.
    const tall = async (act) => {
      await h.evaluate((id) => {
        window.__tall = new Promise((done) => {
          const out = [], till = performance.now() + 1800
          const read = () => { out.push(document.querySelector(`[data-task-row][data-id="${id}"]`)?.closest('[data-index]').getBoundingClientRect().height ?? null); if (performance.now() < till) requestAnimationFrame(read); else done(out) }
          requestAnimationFrame(read)
        })
      }, banjo)
      await act()
      return await h.evaluate(() => window.__tall)
    }
    await banjoRow.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(400)
    const whole = (await banjoRow.boundingBox())?.height ?? 0
    const shuts = await tall(() => banjoRow.locator('[data-task-tick]').click({ timeout: 4000 }).catch(() => null))
    const again = shuts.slice(shuts.findIndex((one) => one !== null && one < whole / 2)).filter((one) => one !== null && one > whole / 2)
    await banjoRow.waitFor({ state: 'detached', timeout: 6000 }).catch(() => null); await h.waitForTimeout(600)
    const opensOut = await tall(() => h.keyboard.press('Meta+z')); const first = opensOut.find((one) => one !== null)
    check('a task ticked in Maybe: its row shuts once and never stands there again; ⌘Z opens it out from nothing, back in Maybe',
      whole > 20 && shuts.some((one) => one !== null && one < whole / 2) && !again.length && first < whole / 2 && opensOut.at(-1) > whole - 1 && await waits(),
      JSON.stringify({ whole, again: again.length, least: Math.min(...shuts.map((one) => one ?? 0)), first, last: opensOut.at(-1) }))
    // Two tasks with a tag of their own put in Maybe and one done, then the tag opened to see what is left of it (the
    // owner, 23 Dec: "how do i view tasks with this tag as well?"): its page said “Everything with #luthier is done”.
    // “Show them” opens the two, ↓ and E tick one, and the head counts each part apart; Tasks' own “Tag” filter, which
    // never offered a tag worn only in Maybe, leaves the one still waiting.
    for (const words of ['Carve a new bridge #luthier', 'Bend the ribs #luthier', 'Buy hide glue #luthier']) await s.v('task:add', words, null)
    await s.v('task:done', (await named('Buy hide glue #luthier')).id)
    for (const words of ['Carve a new bridge #luthier', 'Bend the ribs #luthier']) await s.v('task:hold', (await named(words)).id, new Date().toISOString())
    await s.send('tag', 'luthier'); await h.locator('[data-tag-page]:visible').first().waitFor({ timeout: 8000 }).catch(() => null); await h.waitForTimeout(900)
    const tagPage = () => h.evaluate(() => { const page = [...document.querySelectorAll('[data-tag-page]')].find((one) => one.checkVisibility()); const said = (at) => page?.querySelector(at)?.innerText.replace(/\s+/g, ' ').trim() ?? ''; return { head: said('[data-tag-held]').replace(/ ?· ?/g, ' · '), nothing: said('[data-tag-nothing] p'), done: /is done/.test(page?.innerText ?? 'is done'), rows: [...(page?.querySelectorAll('[data-tag-maybe] [data-task-row]') ?? [])].length } })
    const shut = await tagPage()
    await h.locator('[data-show-maybe]:visible').click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(900)
    const opened = await tagPage()
    await h.keyboard.press('ArrowDown'); await h.waitForTimeout(300); await h.keyboard.press('e'); await h.waitForTimeout(1800)
    const ticked = await tagPage()
    check('a tag worn only by tasks in Maybe: its page counts them apart, says they wait and never “done”, “Show them” opens both, and ↓ then E ticks one',
      shut.head === '2 tasks in Maybe · 1 done' && shut.nothing === 'Nothing to do now, 2 wait in Maybe' && !shut.done && shut.rows === 0 && opened.rows === 2 && ticked.head === '1 task in Maybe · 2 done' && ticked.rows === 1,
      JSON.stringify({ shut, opened, ticked }))
    await s.go('alltasks')
    // Picked in “Tag”, and pressed again to take it off: the rest of the walk's tasks come back.
    const byTag = async () => {
      await h.locator('[data-display]:visible').first().click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(600)
      await h.locator('[data-panel-row]:visible', { hasText: /^Tag/ }).locator('button').first().click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(400)
      await h.getByRole('menuitemcheckbox', { name: '#luthier' }).first().click({ timeout: 4000 }).catch(() => null); await h.waitForTimeout(500)
      await h.keyboard.press('Escape'); await h.waitForTimeout(300); await h.keyboard.press('Escape'); await h.waitForTimeout(700)
      return await h.evaluate(() => ({ rows: [...document.querySelectorAll('[data-task-row]')].filter((one) => one.checkVisibility()).length, maybe: document.querySelector('[data-on-hold]')?.innerText.match(/Maybe\s*(\d+)/)?.[1] ?? null, done: document.querySelector('[data-done-fold]')?.innerText.match(/Done\s*(\d+)/)?.[1] ?? null }))
    }
    const tagged = await byTag(), back = await byTag()
    check('Tasks filtered by a tag worn only in Maybe: the filter offers it, and only “Maybe 1” and the “Done 2” that wear it are left', tagged.rows === 0 && tagged.maybe === '1' && tagged.done === '2' && back.rows > 5, JSON.stringify({ tagged, back }))
    // Three picked with ⌘ held, then done from the bar: they leave together, each shut a little at a time, and ⌘Z has all three back.
    const three = ['Sort the slides', 'Post the parcel', 'Mend the lamp']
    for (const one of three) await s.v('task:add', `${one} today`, null, true)
    await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(1200)
    const lot = (name) => h.locator('[data-task-row]').filter({ hasText: name }).first()
    // Written last, they stand last: the list is wheeled down to them, as only the rows near the window are drawn.
    await h.mouse.move(700, 500)
    for (let n = 0; n < 20 && !(await lot(three.at(-1)).isVisible().catch(() => false)); n++) { await h.mouse.wheel(0, 500); await h.waitForTimeout(200) }
    for (const one of three) await lot(one).locator('button[data-row]').first().click({ modifiers: ['Meta'], position: { x: 60, y: 10 }, timeout: 4000 }).catch(() => null)
    const lotLeft = await leaving('[data-task-row]', three, () => h.getByRole('button', { name: 'Complete 3', exact: true }).first().click({ timeout: 4000 }).catch(() => null))
    await h.waitForTimeout(600)
    const goneAll = (await s.v('tasks')).filter((t) => three.includes(t.title)).map((t) => t.status).join(' ')
    await h.keyboard.press('Meta+z'); await h.waitForTimeout(1500)
    const backAll = (await s.v('tasks')).filter((t) => three.includes(t.title)).map((t) => t.status).join(' ')
    check('three tasks done at once from the bar shut together over several frames, and ⌘Z has all three open again', lotLeft.length === 3 && shutsSoftly(lotLeft) && goneAll === 'done done done' && backAll === 'open open open', JSON.stringify({ lotLeft, goneAll, backAll }))
    for (const one of three) await s.v('task:done', (await named(one))?.id)
    const { id: trip } = await s.v('task:add', 'Pack for Lisbon !1', null, true)
    const [, later] = [await s.v('task:light', trip, 'Find the passport'), await s.v('task:light', trip, 'Learn some Portuguese')]
    await s.v('task:hold', later, new Date().toISOString())
    await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(1200)
    // A long list draws only what is near: scrolled down to it, as a person would.
    const says = async (box) => {
      const row = h.locator(box).filter({ hasText: 'Pack for Lisbon' }).first()
      for (let n = 0; n < 14 && !await row.count(); n++) { await h.mouse.move(700, 500); await h.mouse.wheel(0, 500); await h.waitForTimeout(200) }
      return ((await row.innerText({ timeout: 4000 }).catch(() => '')).match(/\d+\/\d+/) ?? [''])[0]
    }
    const counts = { Tasks: await says('[data-task-row]') }
    // Home's “Next up” holds twelve, and this walk has made more than that by now: one of its own finished makes room.
    await s.v('task:done', (await named('Ring the dentist'))?.id)
    await homeTasks(); counts.Home = await says('[data-page] [data-index]')
    check('a task with one of its two subtasks in Maybe counts both on Home as in Tasks', counts.Tasks === '0/2' && counts.Home === counts.Tasks, JSON.stringify(counts))
    // Later cleared out in one go: a tag's heading goes with its last row. The light subtasks of tasks on other tabs are
    // never rows here, yet they kept “No tag yet 0” standing over nothing, and “Maybe” from saying it is all that is left.
    await s.send('view', 'alltasks'); await h.waitForTimeout(900)
    await h.getByRole('tab', { name: 'Later' }).first().click(); await h.waitForTimeout(1200)
    const parts = () => h.evaluate(() => [...document.querySelectorAll('[data-row-part], [data-tag-fold]')].filter((one) => one.getClientRects().length).map((one) => one.innerText.replace(/\s+/g, ' ').trim()))
    const before = await parts()
    await h.locator('[data-task-row]').first().hover(); await h.keyboard.press('Meta+a'); await h.waitForTimeout(400)
    await h.keyboard.press('Backspace'); await h.waitForTimeout(2500)
    const after = await parts()
    check('Later with every task of it in the Bin: no tag’s heading stands over nothing, and “Maybe” says nothing else is here',
      before.some((one) => /No tag yet [1-9]/.test(one)) && after.length === 1 && /^Maybe .*Nothing else here/.test(after[0]), JSON.stringify({ before, after }))
  }
  // The Calendar opened asks which days the app was opened, never every figure Stats shows (217 ms of main, 23 Dec).
  const opening = await mainAsks(() => s.go('calendar'))
  check('the Calendar opens without working out every figure of Stats', opening.stats === 0, JSON.stringify(opening))
  // A task put on today with the month up: its own week is drawn, never all eleven the run holds (60 to 90 ms, 23 Dec).
  await h.keyboard.press('m'); await h.waitForTimeout(1200)
  const lamp = await s.v('task:add', 'Trim the lamp wick'); await h.waitForTimeout(900)
  const nine = s.now(); nine.setHours(9, 0, 0, 0)
  const weeks = await weeksDrawn(async () => { await s.v('task:save', lamp.id, { due: nine.toISOString(), allDay: 1 }); await h.waitForTimeout(1200) })
  const there = await h.evaluate(() => [...document.querySelectorAll('[data-month-run] [data-plan-task]')].some((one) => /Trim the lamp wick/.test(one.textContent)) || !!document.querySelector('[data-month-run] [data-plan-more]'))
  check('a task put on a day of the month draws that week, not the whole run again', there && weeks > 0 && weeks <= 4, JSON.stringify({ weeks, there }))
} catch (error) { if (!error.skip) check('ran', false, error.stack) } finally { await close() }
done()
