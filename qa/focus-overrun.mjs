// Time's up, and you kept working without seeing it (owner, 3 Dec). An everyday user turns the focus timer on in
// Settings, types a task where Today's tasks are typed, and starts a one-minute session from the task's own page,
// double-clicking “Start” as many people do: one session. Time runs out; they keep "working" (made-up activity through
// main's QA hook, qa:over-active: never real input), and the timer turns to lime paper, opens with “Time’s up”
// on it, and counts the minutes past the end quietly. On the Journal, open beside it, the Now line moves under the session and the session says it ran past its
// time.
// They press “Done”: the pill asks once, “You kept going 23 min past time. Count it?”. They press “Leave it out” by
// mistake, take it back with Undo, and close the question to decide later. The minutes wait as a dashed draft in Today
// by the hour on the Journal's page (one session, one draft) and in the task's Sessions; there they count it, and the
// task's time grows by those minutes, not by the idle ones.
// Set up through the screen (Settings, Today's line, the task's page). The one seam: the clock moved forward
// (shiftClock), as nothing else makes an hour pass in a test.
//   QA_ARGS=--sandbox QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [QA_SHOTS=<dir>] node qa/focus-overrun.mjs
import { mkdirSync } from 'fs'
import { checks } from './harness.mjs'
import { sandbox, shiftClock, CALM_HOUR } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const SHOTS = process.env.QA_SHOTS ?? process.env.SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 900, at: CALM_HOUR })
const { electron, h, v, look, errors } = c
h.setDefaultTimeout(10000)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const MIN = 60_000
const TASK = 'Write up the bee survey'

// The seam: the clock moved on in main and every window, as task-in-session.mjs does, so a session runs out in seconds.
const base = c.now().getTime() - Date.now()
let ahead = 0
const forward = async (ms) => {
  ahead += ms
  await electron.evaluate((_, [code, by]) => new Function(`(${code})(${by})`)(), [shiftClock.toString(), base + ahead])
  await electron.context().addInitScript(`(${shiftClock.toString()})(${base + ahead})`)
  for (const page of electron.windows()) await page.evaluate(`(${shiftClock.toString()})(${base + ahead})`).catch(() => {})
}
const windowOf = async (part) => {
  for (let i = 0; i < 60; i++) {
    const found = electron.windows().find((one) => one.url().includes(part))
    if (found) return found
    await wait(200)
  }
  throw new Error(`no window ${part}`)
}
/** Until `test` holds, at most `tries` looks a quarter second apart. */
const until = async (test, tries = 40) => { for (let i = 0; i < tries; i++) { if (await test().catch(() => false)) return true; await wait(250) } return false }
/** A picture in the light and the dark look, of the pill window or a part of the main one. */
const both = async (name, take) => {
  if (!SHOTS) return
  for (const one of ['light', 'dark']) { await look(one); await wait(500); await take(`${SHOTS}/${name}-${one}.png`) }
  await look('light'); await wait(300)
}
const spentMs = async (id) => (await v('sessions:spent')).spent[id]?.[0] ?? 0
/** Tells a page which keys are filled with the ink, the one the timer hopes for: the others are only a shade of it. */
const teach = (page) => page.evaluate(() => void (window.filledKey = (one) => { const c = getComputedStyle(one).backgroundColor; return c !== 'rgba(0, 0, 0, 0)' && !/(\/ |rgba\([^)]*, )0?\.\d+\)$/.test(c) }))
/** The timer opened as a person opens it: a press on it, left of the middle, clear of “+10 min”. */
const press = async (page) => {
  if ((await page.$eval('[data-island]', (one) => one.getAttribute('data-island')).catch(() => null)) === 'open') return
  await page.click('[data-timer-small] [data-timer-press]', { position: { x: 14, y: 14 }, timeout: 5000 }).catch(() => {}); await wait(800)
}
/** The filled buttons on the pill's end screen, the pointer resting on the question's words (a button under it is only
 * pointed at, not filled): their words. */
const filled = async (pill) => (await teach(pill), await pill.hover('[data-over-question]').catch(() => {}), await wait(300), pill.evaluate(() => [...document.querySelectorAll('[data-end-screen] button')].filter(window.filledKey).map((one) => one.textContent.trim())))
/** A sidebar row, clicked as a person does (Tasks through its own view's door when the row is out of reach). */
const side = async (name) => {
  const row = h.locator('aside [data-side-row]', { hasText: name }).first()
  if (await row.count()) await row.click()
  else await c.go('today')
  await h.waitForTimeout(1200)
}
/** The Journal's day, as its "Today by the hour" reads: each session block's words, its draft's, and where Now stands. */
const dayLine = () => h.evaluate(() => {
  const line = document.querySelector('[data-day-timeline]')
  if (!line) return null
  const rows = [...line.querySelectorAll(':scope > ul > li')]
  const now = rows.findIndex((one) => one.hasAttribute('data-now-line'))
  const blocks = rows.map((one, at) => ({ at, id: one.getAttribute('data-line-session') })).filter((one) => one.id)
  // The Now line says its own time ("Now, 14:35"): the clock's minute, not the one the page last heard. A session
  // running is now: its own row carries the red "Now" (the owner, 14 Dec: a block saying "Now" with the line under it).
  const said = rows[now]?.getAttribute('aria-label') ?? rows[now]?.querySelector('[aria-label]')?.getAttribute('aria-label') ?? ''
  const running = rows.findIndex((one) => one.hasAttribute('data-running'))
  return {
    blocks: blocks.length,
    nowOnRunning: running >= 0 && now === running && rows.filter((one) => one.hasAttribute('data-now-line')).length === 1,
    nowSaid: said,
    nowTrue: Number(said.match(/:(\d\d)/)?.[1]) === new Date().getMinutes(),
    when: [...line.querySelectorAll('[data-session-when]')].map((one) => one.textContent.trim()),
    drafts: [...line.querySelectorAll('[data-over-draft]')].map((one) => one.textContent.trim())
  }
})

try {
  // A Mac without a notch: the pill hangs free at the top middle, under the menu bar, where a tiled window's tab row
  // meets it. Since cut list #54 (22981c137, 15 Dec) the pill sits under the notch wherever there is one, in the menu
  // bar over no tab, so on the test Mac, which has one, the pill-gap steps below met no pill over the row at all.
  await electron.evaluate(() => { process.env.HALIGTREE_QA_NOTCH = 'none' })
  // Settings › Focus timer, turned on as a person does it: the app menu's “Settings…”, then its switch.
  await electron.evaluate(({ Menu }) => {
    const find = (items) => { for (const one of items) { if (one.label === 'Settings…') return one; const found = one.submenu && find(one.submenu.items); if (found) return found } return null }
    find(Menu.getApplicationMenu()?.items ?? [])?.click()
  })
  await h.waitForTimeout(1200)
  // Its own list of parts, left of the page: “Tasks”.
  await h.locator('[data-section="Tasks"]').first().click()
  await h.waitForTimeout(1200)
  const toggle = h.locator('[role=switch][aria-label="Focus timer and site blocking"]').first()
  await toggle.scrollIntoViewIfNeeded()
  if ((await toggle.getAttribute('aria-checked')) !== 'true') await toggle.click()
  await h.waitForTimeout(600)
  check('Settings: the focus timer is on', (await v('settings')).focusTools === true)

  // The task, typed where Today's tasks are typed.
  await side(/^Tasks/)
  await h.getByRole('tab', { name: 'Today' }).first().click()
  await h.waitForTimeout(800)
  await h.locator('[data-write-here]').first().click()
  await h.waitForTimeout(800)
  await h.keyboard.type(TASK, { delay: 20 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(900)
  await h.keyboard.press('Escape')
  await h.waitForTimeout(500)
  const task = (await v('tasks')).find((one) => one.title === TASK && one.status === 'open')?.id
  check('the task is made from Today’s line', !!task)

  // Its own page: Sessions › “Start a focus session”, one minute, and “Start” double-clicked, as many people click
  // a button (the race behind two sessions shown for one start, 13 Dec).
  await h.locator(`[data-task-row][data-id="${task}"] [data-title]`).first().click()
  await h.locator('[data-task-sessions] button', { hasText: /^Start a focus session$/ }).first().click()
  await h.locator('[data-start-focus] input[aria-label="How long"]').fill('1 min')
  await h.locator('[data-start-focus] button[type=submit]').dblclick()
  const pill = await windowOf('view=focus')
  await pill.evaluate(() => { const small = () => document.querySelector('[data-timer-small]')?.textContent ?? ''; new MutationObserver(() => /Paused/.test(small()) && (window.saidPaused = small())).observe(document.body, { childList: true, subtree: true, characterData: true }) })
  // The five-second count-in (Settings' default) lets it go.
  await until(async () => { const now = await v('focus:now'); return now?.taskId === task && !now.pausedAt }, 60)
  const rows = await v('sessions', task)
  check('“Start” double-clicked starts one session, not one ended at once and a second', rows.length === 1 && !rows[0].endedAt, JSON.stringify(rows.map((one) => ({ id: one.id.slice(0, 8), ended: one.endedAt }))))
  const first = (await v('focus:now'))?.id

  // In its last minute, shut, “+10 min” is on the pill itself, and a name of three words still has its room beside it and the
  // clock (22 Dec: larger words beside it cut “Hang the washing”). A longer one ends in “…”, as a name does anywhere.
  const roomFor = (words) => pill.evaluate((said) => {
    const one = document.querySelector('[data-timer-name]')
    if (!one) return null
    const copy = Object.assign(one.cloneNode(), { textContent: said }); copy.style.cssText = 'position:fixed;width:max-content'
    one.parentElement.append(copy); const needs = copy.getBoundingClientRect().width; copy.remove()
    return { needs: Math.round(needs), has: one.clientWidth, key: !!document.querySelector('[data-more-chip]') }
  }, words)
  await until(() => pill.evaluate(() => !!document.querySelector('[data-more-chip]')))
  const lastMinute = await roomFor('Hang the washing')
  const wrongly = await pill.evaluate(() => window.saidPaused ?? null)
  check('from “Starting in 5” to its first second the pill never says “Paused”', wrongly === null, String(wrongly))
  check('in its last minute the shut pill has “+10 min” on it, and room for “Hang the washing” beside it', !!lastMinute && lastMinute.key && lastMinute.needs > 60 && lastMinute.needs <= lastMinute.has, JSON.stringify(lastMinute))
  if (SHOTS) await pill.screenshot({ path: `${SHOTS}/0-last-minute.png` })

  // A power user who tiles windows (AeroSpace): the main window fills the screen's work area, so its tab row sits right
  // under the pill hanging at the top middle (the owner, 14 Dec: the pill covered tabs). Tiled from outside the app, as
  // the tiling manager does it; tabs opened with “+” until the row runs past the pill. With the session running and the
  // pill at rest, no tab or button of the row may be under it: the row leaves it a gap and the tabs flow on after it.
  // Windows are parked off screen in a run: where the app put each one (`qaBounds`, kept by the parking) is read.
  const places = () => electron.evaluate(({ BrowserWindow }) => {
    const at = (part) => { const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes(part)); return win && { ...win.getBounds(), ...win.qaBounds } }
    const pill = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=focus'))
    return { pill: at('view=focus'), home: at('view=home'), seen: pill?.qaBoundsSeen ?? null }
  })
  const untiled = await places()
  const area = await electron.evaluate(({ screen }, pill) => screen.getDisplayMatching(pill).workArea, untiled.pill)
  await c.size(area.width, area.height, area)
  await wait(600)
  const { pill: hung, home: tiled, seen: pillSeen } = await places()
  // What is drawn of it, not the clear room its window keeps round it for its shadow.
  const drawn = await pill.evaluate(() => { const one = document.querySelector('[data-timer]').getBoundingClientRect(); return { left: one.left, right: one.right, bottom: one.bottom } })
  const [across, down] = [hung.x - tiled.x, hung.y - tiled.y]
  const over = { left: across + drawn.left, right: across + drawn.right, top: down, bottom: down + drawn.bottom }
  const tabKeys = () => h.evaluate(() => [...document.querySelectorAll('[data-tabs] [data-tab]')].map((one) => one.getAttribute('data-tab')))
  const had = await tabKeys()
  const wasOn = await h.evaluate(() => document.querySelector('[data-tabs] [data-tab-on]')?.getAttribute('data-tab'))
  const farthest = () => h.evaluate(() => Math.max(0, ...[...document.querySelectorAll('[data-tabs] [data-tab]')].map((one) => one.getBoundingClientRect().right)))
  for (let i = 0; i < 10 && (await farthest()) <= over.right + 40; i++) (await h.locator('[data-tabs] [data-tab-add]').first().click(), await wait(400))
  await wait(600)
  const crosses = await h.evaluate((o) => { const bar = document.querySelector('[data-tabs]')?.getBoundingClientRect(); return !!bar && o.top < bar.bottom && o.bottom > bar.top && o.left < bar.right && o.right > bar.left }, over)
  check('tiled to fill the screen, the window’s tab row is under the pill at rest, hung free below the menu bar', crosses && hung.height <= 110 && over.top >= 0, JSON.stringify({ over, hung, tiled, pillSeen }))
  const under = await h.evaluate((o) => [...document.querySelectorAll('[data-tabs] [role="tab"], [data-tabs] button')].filter((one) => { const r = one.getBoundingClientRect(); return r.width > 0 && r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top }).map((one) => one.getAttribute('aria-label') || one.textContent.trim()), over)
  const beyond = await h.evaluate((o) => [...document.querySelectorAll('[data-tabs] [data-tab]')].some((one) => one.getBoundingClientRect().left >= o.right), over)
  check('no tab or button of the row is under the pill: a gap is left there and the tabs carry on after it', crosses && under.length === 0 && beyond, `under: ${under.join(' | ') || 'none'}; a tab after the pill: ${beyond}`)
  if (SHOTS) await h.screenshot({ path: `${SHOTS}/0-pill-gap.png`, clip: { x: 0, y: 0, width: Math.max(over.right + 200, 800), height: 80 } })
  // Put back as it was: the tabs opened for this closed, the one open before open again, the window its old size.
  for (const key of (await tabKeys()).filter((one) => !had.includes(one))) (await h.locator(`[data-tabs] [data-tab="${key}"] [data-tab-close]`).first().click({ force: true }).catch(() => {}), await wait(300))
  if (wasOn) await h.locator(`[data-tabs] [data-tab="${wasOn}"] [role="tab"]`).first().click().catch(() => {})
  await c.size(untiled.home.width, untiled.home.height, untiled.home)
  await wait(600)

  // The Journal open beside it, as many keep it: the session's block in Today by the hour, Now after its start.
  await side(/^Journal/)
  await until(async () => (await dayLine())?.blocks > 0, 24)

  // Time runs out, and the person works on for 23 minutes of the next 25 (two were away from the Mac). The Journal,
  // open all along, keeps up: the running session's own row says Now within seconds of the clock moving, with no
  // second Now line under it, and the block says it ran past its time, never “14:10 to 14:11 · Now” at 14:35.
  await forward(25 * MIN)
  const fresh = await until(async () => { const seen = await dayLine(); return seen?.nowOnRunning && seen.nowTrue }, 24)
  check('the Journal’s Now is the running session’s own row, one Now only, at the clock’s minute within 6 s of the clock moving', fresh, JSON.stringify(await dayLine()))
  const running = (await dayLine())?.when.at(-1) ?? ''
  check('the running session says it ran past its time, not “Now”', /Still going, 2\d min past its time$/.test(running), running)
  await until(() => pill.evaluate(() => !!document.querySelector('[data-timeup]')))
  const counted = await v('qa:over-active', 23 * MIN)
  check('only the minutes the Mac was in use count past the end', Math.round(counted / MIN) === 23, `${counted / MIN} min`)
  // It opens by itself as the time ends, on lime paper: the one look for it wherever the timer sits (the owner, 23 Dec:
  // "greenish limeish").
  const looks = () => pill.evaluate(() => { const one = document.querySelector('[data-timer]'); const sheet = document.querySelector('[data-timer-sheet]'); return { tone: one?.getAttribute('data-tone'), paper: sheet ? getComputedStyle(sheet).opacity : null, open: one?.getAttribute('data-island') === 'open' } })
  await until(async () => { const seen = await looks(); return seen.open && seen.paper === '1' })
  const up = await looks()
  check('time up, the timer opens by itself, on lime paper', up.tone === 'up' && up.paper === '1' && up.open, JSON.stringify(up))
  const said = await until(() => pill.evaluate(() => /\+23 min over/.test(document.querySelector('[data-over-counting]')?.textContent ?? '')), 120)
  check('it says it quietly under Time’s up: “+23 min over”', said, await pill.evaluate(() => document.querySelector('[data-over-counting]')?.textContent ?? 'none'))
  // In its own look: the small muted line under Time's up, never larger or in the accent.
  const ink = await pill.evaluate(() => { const one = document.querySelector('[data-over-counting]'); const s = getComputedStyle(one); return { size: Math.round(parseFloat(s.fontSize)), muted: !!one.closest('.text-muted-foreground') || one.classList.contains('text-muted-foreground') } })
  check('in the timer’s own small, muted words', ink.size === 13 && ink.muted, JSON.stringify(ink))
  // One quiet accent: the words and the ring say it; no button is filled with it (the owner, 20 Dec: "first draft of claude").
  const filledLoud = await pill.evaluate(() => {
    const swatch = document.body.appendChild(Object.assign(document.createElement('i'), { style: 'background: var(--tt-brand-color-400)' }))
    const accent = getComputedStyle(swatch).backgroundColor; swatch.remove()
    return [...document.querySelectorAll('[data-island] button')].filter((one) => getComputedStyle(one).backgroundColor === accent).map((one) => one.textContent.trim())
  })
  check('at time up no button is in the accent', filledLoud.length === 0, filledLoud.join(' | '))
  await both('1-pill-over', (path) => pill.screenshot({ path }))

  // Looked at and left, it shuts: small, still on lime paper, the name of three words whole beside “Time’s up”.
  await pill.keyboard.press('Escape'); await wait(900)
  const shut = { ...(await looks()), ...(await roomFor('Hang the washing')) }
  check('shut, it is small on lime paper, with room for “Hang the washing” beside “Time’s up”', !shut.open && shut.paper === '1' && shut.needs > 60 && shut.needs <= shut.has, JSON.stringify(shut))
  await both('1-pill-small', (path) => pill.screenshot({ path }))

  // Done, from the open pill.
  await press(pill)
  await pill.locator('[data-island-panel] button', { hasText: /^Done$/ }).first().click()
  const asked = await until(() => pill.evaluate(() => !!document.querySelector('[data-over-ask]')))
  check('closing it asks once, in the pill', asked && /You kept going 23 min past time/.test(await pill.locator('[data-over-ask]').innerText()), asked ? await pill.locator('[data-over-ask]').innerText() : 'no ask')
  const id = first
  // One filled button at a time (the owner, 13 Dec: "visual competition" between “Count” and Done).
  await wait(400)
  const waiting = await filled(pill)
  check('while it asks, “Count” is the one filled button; Done waits, quiet', waiting.length === 1 && /^Count/.test(waiting[0]), waiting.join(' | '))
  check('the session itself counts up to its end (one minute), the overrun not yet', Math.round((await spentMs(task)) / 1000) === 60, `${await spentMs(task)} ms`)
  await both('2-ask', (path) => pill.screenshot({ path }))

  // A first-timer presses the wrong one, and takes it back.
  await pill.click('[data-over-leave]')
  await until(() => pill.evaluate(() => document.querySelector('[data-over-ask]')?.getAttribute('data-over-ask') === 'left'))
  check('“Leave it out” leaves it out, and says so with Undo', (await v('session:over-of', id))?.state === 'left' && await pill.locator('[data-over-undo]').isVisible())
  await wait(400)
  const answered = await filled(pill)
  check('answered, Done fills in: the one filled button now', answered.length === 1 && answered[0] === 'Done', answered.join(' | '))
  await pill.click('[data-over-undo]')
  await until(() => pill.evaluate(() => !!document.querySelector('[data-over-count]')))
  check('Undo puts the question back, the minutes a draft again', (await v('session:over-of', id))?.state === 'draft' && await pill.locator('[data-over-count]').isVisible())
  // Not sure yet: the end screen closed with its “Done”, the question left to decide later.
  await pill.click('[data-end-done]')
  await wait(800)
  check('closed unanswered, it stays a draft', (await v('session:over-of', id))?.state === 'draft')

  // The Journal's page today: one session, its dashed draft under it, saying plainly what the minutes are.
  const day = await until(async () => (await dayLine())?.drafts.length > 0)
  const seen = await dayLine()
  check('Today by the hour shows exactly one session block for the one session started', seen?.blocks === 1, JSON.stringify(seen))
  check('the draft sits under its session', day && await h.evaluate((sid) => !!document.querySelector(`[data-day-timeline] [data-line-session="${sid}"] [data-over-draft]`), id))
  const dashed = await h.evaluate(() => getComputedStyle(document.querySelector('[data-day-timeline] [data-over-draft]')).borderStyle)
  check('as a dashed bar', dashed === 'dashed', dashed)
  // 14:11 to 14:35 is 24 minutes; 23 counted: the one away is said, so the numbers add up.
  check('it says why 23 of the 24 minutes: one away from the Mac', /23 min/.test(seen?.drafts[0] ?? '') && /not counting 1 min away/.test(seen?.drafts[0] ?? ''), seen?.drafts[0])
  // Not a dead end: the way to count it is in sight, not behind a click nobody knows to make.
  const offered = await h.evaluate(() => { const bar = document.querySelector('[data-day-timeline] [data-over-draft]'); const count = bar?.querySelector('[data-over-count]'); return { count: count?.textContent?.trim() ?? null, shown: !!count && count.getBoundingClientRect().height > 0, leave: !!bar?.querySelector('[data-over-leave]') } })
  check('the draft shows “Count 23 min” and “Leave it out” right there', offered.shown && offered.count === 'Count 23 min' && offered.leave, JSON.stringify(offered))
  if (day) await both('3-draft-day', async (path) => { await h.locator('[data-day-timeline] [data-over-draft]').scrollIntoViewIfNeeded(); const b = await h.locator(`[data-line-session="${id}"]`).boundingBox(); await h.screenshot({ path, clip: { x: Math.max(0, b.x - 80), y: Math.max(0, b.y - 40), width: Math.min(900, b.width + 160), height: b.height + 80 } }) })

  // The task's Sessions: the same draft, counted there.
  await side(/^Tasks/)
  await h.locator(`[data-task-row][data-id="${task}"] [data-title]`).first().click()
  const inTask = await until(() => h.evaluate(() => !!document.querySelector('[data-task-sessions] [data-over-draft]')))
  check('the task’s Sessions shows the draft too', inTask)
  if (inTask) await both('4-draft-task', async (path) => { const one = h.locator('[data-task-sessions]'); await one.scrollIntoViewIfNeeded(); await one.screenshot({ path }) })
  await h.click('[data-task-sessions] [data-over-draft] [data-over-count]')
  const gone = await until(() => h.evaluate(() => !document.querySelector('[data-task-sessions] [data-over-draft]')))
  check('counted, the dashed bar goes', gone)
  check('and the task’s time grows by the 23 active minutes, not the 25 since', Math.round((await spentMs(task)) / MIN) === 24, `${(await spentMs(task)) / MIN} min`)
  const stats = await v('focus:task', task)
  check('the task’s focus numbers say the same', stats.minutes === 24, JSON.stringify(stats.minutes))
  // The task's log too, right under the total: it said "1 min of focus" under 24 min (22 Dec).
  const inLog = () => h.evaluate(() => document.body.innerText.match(/\S+ \S+ of focus/g) ?? [])
  const logged = await until(async () => { const said = await inLog(); return said.length > 0 && said.every((one) => one === '24 min of focus') })
  check('the task’s log says “24 min of focus”', logged, (await inLog()).join(' | ') || 'none')

  // The next one, on another task, the way the evening goes on (the owner, 14 Dec: the day page showed the ended
  // session as running and missed the new one). Typed on Today's line, started from its page; then the Journal,
  // where the first reads as ended and only the new one is running.
  await h.getByRole('tab', { name: 'Today' }).first().click()
  await h.locator('[data-write-here]').first().click()
  await h.waitForTimeout(600)
  await h.keyboard.type(`${TASK} next`, { delay: 20 })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(900)
  await h.keyboard.press('Escape')
  const next = (await v('tasks')).find((one) => one.title === `${TASK} next` && one.status === 'open')?.id
  await h.locator(`[data-task-row][data-id="${next}"] [data-title]`).first().click()
  await h.locator('[data-task-sessions] button', { hasText: /^Start a focus session$/ }).first().click()
  await h.locator('[data-start-focus] input[aria-label="How long"]').fill('25 min')
  await h.locator('[data-start-focus] button[type=submit]').click()
  await until(async () => (await v('focus:now'))?.taskId === next, 60)
  const second = (await v('focus:now'))?.id
  await side(/^Journal/)
  const caught = await until(() => h.evaluate((sid) => !!document.querySelector(`[data-day-timeline] [data-line-session="${sid}"][data-running]`), second), 24)
  const runningRows = await h.evaluate(() => [...document.querySelectorAll('[data-day-timeline] [data-running]')].map((one) => one.getAttribute('data-line-session')))
  check('a second session on another task: the Journal shows it running, and the first as ended, not running', caught && runningRows.length === 1 && runningRows[0] === second && first !== second, JSON.stringify({ runningRows, second, first }))
  // Its minutes past time were counted, so it ended when they did: “14:10 to 14:11 · 24 min” was read under both.
  const ended = await h.evaluate((sid) => [document.querySelector(`[data-line-session="${sid}"] [data-session-when]`), document.querySelector(`[data-day-session="${sid}"]`)].map((one) => /14:10 to 14:3\d · 24 min/.test(one?.innerText.replace(/\s+/g, ' ') ?? '') || one?.innerText.slice(0, 160)), first)
  check('the ended one says when it really ended, in the hours and in Sessions', ended.every((one) => one === true), JSON.stringify(ended))
  // Someone who times their tea while they work: a timer started over the session is the one shown; the session comes
  // back the moment its time is up, and rings; ended, the tea is shown again. Rounds started over the tea leave it
  // running, and it rings in its turn (22 Dec: what was started first ran out in silence, or was thrown away).
  const onPill = async (id, name) => {
    const top = await until(async () => (await v('focus:now'))?.id === id)
    return name ? top && (await until(() => pill.evaluate((n) => !!document.querySelector('[data-timeup]') && document.body.innerText.includes(n), name))) : top
  }
  const tea = await v('timer:start', 'Green tea', 40 * MIN)
  const teaFirst = await onPill(tea)
  await forward(26 * MIN)
  const sessionRang = await onPill(second, `${TASK} next`)
  await v('session:end', second, '', false)
  const teaAgain = await onPill(tea)
  check('a timer started over a session shows; the session comes back as its time is up, and rings; ended, the timer is there again', teaFirst && sessionRang && teaAgain, JSON.stringify({ teaFirst, sessionRang, teaAgain }))
  const rounds = await v('rounds:start', 'Essay', { rounds: 2, workMs: 25 * MIN, breakMs: 5 * MIN, longMs: 15 * MIN })
  const roundsFirst = await onPill(rounds)
  await forward(15 * MIN)
  const teaRang = await onPill(tea, 'Green tea')
  await v('session:cancel', tea)
  const roundsAgain = await onPill(rounds)
  check('rounds started over a timer leave it running: it rings as its time is up, and the rounds are there after it', roundsFirst && teaRang && roundsAgain, JSON.stringify({ roundsFirst, teaRang, roundsAgain }))
  check('no errors on the page', !errors.length, errors.join(' | '))
} finally {
  await c.close()
}
done()
