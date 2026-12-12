// Tasks' tabs walked one after another, as the user did (23 Nov: "something confusing ... only obvious when you move
// through them"): the bar's controls stand still from tab to tab, the count is what is shown, "On hold" is one folded
// list at the foot of each tab with its dates in quiet ink, and the carried-over card picks a day in place.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 900 })
const { h, close } = s
h.setDefaultTimeout(8000)
try {
  await s.v('settings:set', { carryAsk: 2 })
  await h.locator('aside [data-side-row]', { hasText: /^Tasks/ }).first().click(); await h.waitForTimeout(1500)
  // A fresh start's leftovers: some on hold, as on the user's book.
  const at = await h.evaluate(() => new Date().toISOString())
  // Light subtasks (item 286) are counted nowhere: steps under a task, never tasks to go.
  const open = (await s.v('tasks')).filter((t) => t.status === 'open' && !t.light)
  for (const one of open.filter((t) => !t.dueAt).concat(open.filter((t) => t.recurrence)).slice(0, 6)) await s.v('task:hold', one.id, at)
  const bar = () => h.evaluate(() => {
    const box = (sel) => { const r = document.querySelector(`[data-page] header ${sel}`)?.getBoundingClientRect(); return r && r.width ? Math.round(r.left) : null }
    const said = document.querySelector('[data-page] header')?.textContent?.match(/(\d+) to go/)?.[1]
    const rows = [...document.querySelectorAll('[data-task-row]')].filter((r) => !r.hasAttribute('data-set-aside')).length
    const held = document.querySelector('[data-on-hold]')
    const last = [...document.querySelectorAll('[data-task-row], [data-on-hold]')].at(-1)
    return { display: box('[data-display]'), search: box('input'), said: said ? Number(said) : null, rows, heldOpen: held?.getAttribute('aria-expanded'), heldLast: !!held && last === held }
  })
  const seen = {}
  for (const tab of ['Today', 'Upcoming', 'Later', 'Routines', 'All']) {
    await h.getByRole('tab', { name: tab }).first().click(); await h.waitForTimeout(900)
    seen[tab] = await bar()
  }
  const lefts = new Set(Object.values(seen).map((one) => `${one.display}`))
  check('the bar\'s Sort button stands in one place on every tab, Today included', lefts.size === 1 && !lefts.has('null'), JSON.stringify(seen))
  // All's list is long enough that VirtualList leaves some rows unmounted; the header still counts every open
  // task that is not on hold (tasks IPC drops held ones). Smaller tabs keep the drawn-row check.
  const openFree = (await s.v('tasks')).filter((t) => t.status === 'open' && !t.light).length
  const held = (await s.v('tasks:held')).length
  check("\"N to go\" counts the tasks shown, never those folded in Maybe", held > 0 && seen.All?.said === openFree && Object.entries(seen).every(([tab, one]) => tab === 'All' || one.said === null || one.said === one.rows), JSON.stringify({ seen, openFree, held }))
  check('"Maybe" is folded and last on every tab that has it', Object.values(seen).filter((one) => one.heldOpen).every((one) => one.heldOpen === 'false' && one.heldLast), JSON.stringify(seen))
  // Its tasks, opened: dates in quiet ink, never a red "Late". At the foot of the list, scrolled to.
  await h.mouse.move(700, 500); for (let n = 0; n < 12; n++) await h.mouse.wheel(0, 800); await h.waitForTimeout(600)
  await h.locator('[data-on-hold]').first().click(); await h.waitForTimeout(600)
  const ink = await h.evaluate(() => { const meta = document.querySelector('[data-set-aside] [data-task-meta] span'); const quiet = document.createElement('span'); quiet.className = 'text-muted-foreground'; document.body.append(quiet); const want = getComputedStyle(quiet).color; quiet.remove(); return { got: meta && getComputedStyle(meta).color, want } })
  check('a task on hold shows its dates in quiet ink', !!ink.got && ink.got === ink.want, JSON.stringify(ink))
  await h.locator('[data-on-hold]').first().click(); await h.waitForTimeout(400)
  // An everyday user with Vim on opens a task on Today and pushes the wheel over its page, both ways (the owner, 12 Dec:
  // "if i scroll up on the page, the content snaps up"): its first push gave the task's words column the room kept for
  // "New", and "Subtasks" jumped 60px up with no glide. Read every 50 ms: it moves only as far as the page scrolls.
  await h.evaluate(() => { localStorage.setItem('vim', 'on'); window.dispatchEvent(new StorageEvent('storage', { key: 'vim', newValue: 'on' })) })
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(900)
  await h.locator('[data-task-row]:not([data-set-aside]) button[data-row] [data-title]').first().click(); await h.waitForTimeout(1200)
  const subtasks = () => h.evaluate(() => {
    const head = [...document.querySelectorAll('[data-open] h3')].find((one) => one.textContent.trim().startsWith('Subtasks'))
    return { y: head ? head.getBoundingClientRect().top : null, top: document.querySelector('[data-open] > [data-grow]')?.scrollTop ?? 0 }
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
  // An everyday user picks three tasks and right-clicks them: the same menu as one task's (the owner, 12 Dec: "why the
  // inconsistency"), its Priority circles the same five, and High given there makes all three High.
  await h.getByRole('tab', { name: 'Today' }).first().click(); await h.waitForTimeout(900)
  const listed = () => h.locator('[data-task-row]:not([data-set-aside]) button[data-row][data-id]').evaluateAll((all) => [...new Set(all.map((one) => one.dataset.id))])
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
    three.length === 3 && alone.circles.length === 5 && JSON.stringify(many.circles) === JSON.stringify(alone.circles) && JSON.stringify(many.islands) === JSON.stringify(alone.islands) && /^Mark 3 done/.test(many.done ?? ''), JSON.stringify({ three, alone, many }))
  await h.locator('[role=menu] [role=group][aria-label="Its priority"] [role=menuitemradio]', { hasText: /^High$/ }).first().click().catch(() => {})
  await h.waitForTimeout(800)
  const levels = (await s.v('tasks')).filter((t) => three.includes(t.id)).map((t) => t.priority)
  check('…and High there makes all three High', levels.length === 3 && levels.every((one) => one === 2), JSON.stringify(levels))
  await h.keyboard.press('Escape'); await h.waitForTimeout(300)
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
} catch (error) { if (!error.skip) check('ran', false, error.stack) } finally { await close() }
done()
