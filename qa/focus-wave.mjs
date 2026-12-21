// Focus sessions, the bubble and the site blocker, end to end on sandbox data:
// ticking on to start and quiet in breaks; a bare session (no task) from ⌘K's
// “Start focus” with a length picked or typed, and from ⌃⌥⌘S's ask; named in
// the bubble and on the day's page; the bubble's goal opening its task at its
// Sessions part; End early laid out as a Mac alert; the send button plainly a
// button once there is something to keep; the bubble folding once the pointer
// has gone; a break's one card; Go again and Done for now after a break; under
// the notch tips opening below and Keep going outlined and folding away; the
// pill put back on waking; the glow never full screen and rounded on a Mac's
// own screen; “Try it for 5 minutes”; the Sessions panel's room, its sites read
// as on or offered, Manage, and “Block the big three”.
//
//   npx electron-vite build --outDir out-focus
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=out-focus/main/index.js HALIGTREE_QA_AWAY=1 SHOT=<dir> node qa/focus-wave.mjs
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

// MET Norway's answer stood in (main/day-sky.ts reads it only under test; nothing is sent): light rain showers this hour.
const fakeSky = mkdtempSync(join(tmpdir(), 'haligtree-qa-sky-'))
process.env.HALIGTREE_QA_WEATHER = join(fakeSky, 'forecast.json')
writeFileSync(process.env.HALIGTREE_QA_WEATHER, JSON.stringify({ type: 'Feature', properties: { meta: { units: {} }, timeseries: [{ time: new Date().toISOString(), data: {
  instant: { details: { air_temperature: 9.1 } }, next_1_hours: { summary: { symbol_code: 'lightrainshowers_day' } }, next_6_hours: { summary: { symbol_code: 'cloudy' } } } }] } }))
process.on('exit', () => rmSync(fakeSky, { recursive: true, force: true }))

const SHOT = process.env.SHOT ?? 'scratchpad/focus-wave'
mkdirSync(SHOT, { recursive: true })
const { check, done } = checks()
const wait = (ms) => new Promise((go) => setTimeout(go, ms))

const c = await sandbox({ width: 1100, height: 860 })
const { electron, h, v, page: box } = c
const windowOf = async (part) => {
  for (let i = 0; i < 60; i++) {
    const found = electron.windows().find((one) => one.url().includes(part))
    if (found) return found
    await wait(200)
  }
  throw new Error(`no window ${part}`)
}
const heard = (win) => win.evaluate(() => [...(window.haligtreeHeard ?? [])])
const island = (pill) => pill.$eval('[data-island]', (one) => one.getAttribute('data-island')).catch(() => null)
// The pointer gone from the pill's window: moved out past its corner, so its page hears it leave (focus-pill.tsx);
// back on it, the probe moves onto it next.
const pointer = async (inside) => void (!inside && (await (await windowOf('view=focus')).mouse.move(-40, -40)))
const theme = async (name) => {
  await h.evaluate((t) => localStorage.setItem('theme', t), name)
  await h.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'theme' })))
  await h.waitForTimeout(500)
}
const sized = async (w, hh) => {
  await electron.evaluate(({ BrowserWindow }, [w, hh]) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.setBounds({ x: 40, y: 40, width: w, height: hh }), [w, hh])
  await h.waitForTimeout(700)
}

try {
  // Walked without a notch until one is stood in (below): the test Mac has a real one, under which the pill sat from
  // the first step since cut list #54, so these steps never saw the pill hang free.
  await electron.evaluate(() => { process.env.HALIGTREE_QA_NOTCH = 'none' })
  // --- 2: the ticking is on to start, in a book that never touched it.
  const fresh = await v('settings')
  check('2: ticking is on to start', fresh.sessionTick === true, String(fresh.sessionTick))
  check('60: “Always block” is off to start in a book that is not the developer’s', fresh.alwaysBlock === false, String(fresh.alwaysBlock))
  await electron.evaluate(({ ipcMain }) => { ipcMain.removeHandler('idle:seconds'); ipcMain.handle('idle:seconds', () => 0) })
  check('weather: “Fill in the weather” is on to start', fresh.journalWeather === true, String(fresh.journalWeather))
  // "Where you wrote it" off, as nearly everyone has it (the example book turns it on for its places): the weather below
  // must fill in from the time zone alone (the owner, 13 Dec: "no one will turn on, but everyone will love finding out").
  await v('settings:set', { sounds: true, motion: true, countIn: false, focusShows: 'bubble', siteBlock: true, blockSites: [], quietStart: '03:00', quietEnd: '03:01', journalPlace: false })

  // --- 25: ⌘K's Start focus, a length typed, and no task.
  await c.go('today')
  await h.keyboard.press('Meta+k')
  await h.waitForTimeout(700)
  await h.keyboard.type('start focus')
  await h.waitForTimeout(500)
  const row = await h.$('[role=dialog] button:has-text("Start focus…")')
  check('25: ⌘K lists “Start focus…”', !!row)
  await row?.click()
  await h.waitForTimeout(500)
  const lengths = await h.$$eval('[role=dialog] button', (all) => all.map((one) => one.textContent.trim()).filter((t) => /^\d+ (min|h)/.test(t)))
  check('25: it asks how long: 25 min, 45 min, 1 h', ['25 min', '45 min', '1 h'].every((one) => lengths.includes(one)), lengths.join(' | '))
  // Three lengths make a short list: ⌘K fits them, never a tall box with an empty half under them (13 Dec sheets).
  const under = await h.evaluate(() => {
    const input = document.querySelector('[role=dialog] input')
    let panel = input?.parentElement
    while (panel && !/rounded-xl/.test(String(panel.className))) panel = panel.parentElement
    const rows = [...document.querySelectorAll('[role=dialog] button')].filter((one) => /^\d+ (min|h)/.test(one.textContent.trim()))
    if (!panel || !rows.length) return null
    return Math.round(panel.getBoundingClientRect().bottom - Math.max(...rows.map((one) => one.getBoundingClientRect().bottom)))
  })
  check('25: the lengths fill the box, with no empty half under them', under !== null && under <= 96, `${under}px under the last length`)
  await h.focus('[role=dialog] input')
  await h.keyboard.type('40')
  await h.waitForTimeout(300)
  const typed = await h.$$eval('[role=dialog] button', (all) => all.map((one) => one.textContent.trim()).filter((t) => /^\d+ (min|h)/.test(t)))
  check('25: a length typed is offered first', typed[0]?.startsWith('40 min'), typed.join(' | '))
  await h.screenshot({ path: `${SHOT}/25-cmdk-lengths.png` })
  await h.keyboard.press('Enter')
  await h.waitForTimeout(1500)
  let now = await v('focus:now')
  check('25: ↵ starts a session with no task, 40 minutes', now?.kind === 'focus' && now.taskId === '' && now.plannedMs === 40 * 60000, JSON.stringify(now && { kind: now.kind, task: now.taskId, ms: now.plannedMs, goal: now.goal }))
  check('25: called “Focus” until named', now?.goal === 'Focus', now?.goal)
  const pill = await windowOf('view=focus')
  pill.on('pageerror', (error) => c.errors.push('PILL PAGEERROR ' + error.message))
  await pill.waitForTimeout(2500)

  // --- 2, 38: the clock ticks in the session.
  check('2: the session ticks', (await heard(pill)).some((one) => one.startsWith('clock-tick')), (await heard(pill)).join(','))

  // --- 25: named in the bubble.
  await pill.hover('[data-island]')
  await pill.waitForTimeout(600)
  check('25: the bubble offers to name a bare session', !!(await pill.$('[data-session-goal="bare"]')))
  await pill.click('[data-session-goal="bare"]')
  await pill.waitForTimeout(300)
  await pill.fill('[data-bare-name-field]', 'Draft the talk')
  await pill.keyboard.press('Enter')
  await pill.waitForTimeout(700)
  now = await v('focus:now')
  check('25: named while it runs', now?.goal === 'Draft the talk', now?.goal)

  // --- 16: the send button, quiet when empty, plainly a button with words in.
  const send = () => pill.$eval('[data-island-send]', (one) => ({ ready: one.hasAttribute('data-ready'), bg: getComputedStyle(one).backgroundColor, opacity: getComputedStyle(one).opacity }))
  const empty = await send()
  await pill.fill('[aria-label="Add a thought to this session\'s log"]', 'Outline first, then slides')
  await pill.waitForTimeout(300)
  const ready = await send()
  check('16: empty, the send button is quiet: a plain key, unfilled, never see-through', !empty.ready && empty.bg === 'rgba(0, 0, 0, 0)' && Number(empty.opacity) === 1, JSON.stringify(empty))
  check('16: with words, it is filled and at full strength', ready.ready && ready.bg !== 'rgba(0, 0, 0, 0)' && Number(ready.opacity) === 1, JSON.stringify(ready))
  await (await pill.$('[data-island]'))?.screenshot({ path: `${SHOT}/16-send-ready.png` })
  await pill.click('[data-island-send]')
  await pill.waitForTimeout(600)
  check('25: a bare session keeps a log', (await v('session-log', now.id)).some((one) => one.text === 'Outline first, then slides'))

  // --- 37: open, then the pointer gone: it folds, whatever else is open.
  await electron.evaluate(({ ipcMain }) => { ipcMain.removeHandler('focus:shot'); ipcMain.handle('focus:shot', () => ({ denied: true })) })
  await pill.click('[aria-label="Add a screenshot"]')
  await pill.waitForTimeout(500)
  check('37: the note that the screen cannot be seen holds it open', !!(await pill.$('[data-screen-denied]')) && (await island(pill)) === 'open')
  await pill.evaluate(() => document.activeElement?.blur())
  await pointer(false)
  await pill.waitForTimeout(3500)
  check('37: the pointer gone a moment, it folds anyway', (await island(pill)) === 'rest', await island(pill))
  await pointer(true)
  await pill.mouse.move(1, 1)
  await pill.waitForTimeout(300)

  // --- 13: End early, as a short Mac alert.
  await pill.hover('[data-island]')
  await pill.waitForTimeout(600)
  await pill.click('[data-island-panel] button:has-text("Stop")')
  await pill.waitForTimeout(500)
  const ask = await pill.evaluate(() => {
    const box = document.querySelector('[data-stop-ask]')
    const question = box?.querySelector('[data-stop-question]')
    const filled = [...(box?.querySelectorAll('button') ?? [])].filter((one) => getComputedStyle(one).backgroundColor !== 'rgba(0, 0, 0, 0)').map((one) => one.textContent.trim())
    const count = box?.querySelector('[data-end-early]')?.getBoundingClientRect()
    const skip = box?.querySelector('[data-abandon]')?.getBoundingClientRect()
    return { question: question?.tagName, inButton: !!question?.closest('button'), filled, countRight: count && skip ? count.left > skip.left : false, text: box?.textContent }
  })
  check('13: “End early?” is words, not a button', ask.question === 'SPAN' && !ask.inButton, JSON.stringify(ask))
  check('13: “Count it” is the one filled button, on the right', ask.filled.length === 1 && ask.filled[0] === 'Count it' && ask.countRight, ask.filled.join(','))
  await (await pill.$('[data-island]'))?.screenshot({ path: `${SHOT}/13-end-early.png` })
  await pill.click('[data-end-early]')
  await pill.waitForTimeout(1200)
  const ended = (await v('session-log:day', new Date().toLocaleDateString('en-CA'))).find((one) => one.id === now.id)
  check('25: counted, a bare session is on the day’s page', !!ended && !ended.abandonedAt && ended.title === 'Draft the talk', JSON.stringify(ended && { title: ended.title }))
  check('14: Keep going, after ending early, is outlined', await pill.$eval('[data-keep-going]', (one) => parseFloat(getComputedStyle(one).borderTopWidth) >= 1).catch(() => false))
  await (await pill.$('[data-island-frame]'))?.screenshot({ path: `${SHOT}/14-keep-going.png` })
  await pointer(true)
  await pill.mouse.move(1, 1)
  await pill.waitForTimeout(9500)
  check('14: left alone, the band folds away in a few seconds, no pick-up line after', !(await pill.$('[data-after="ask"]')) && !(await pill.$('[data-after="pickup"]')), await pill.$eval('[data-after]', (one) => one.dataset.after).catch(() => 'gone'))

  // --- 25: named after, on the day's page.
  await c.go('day')
  await h.waitForTimeout(1200)
  const line = `[data-day-session="${now.id}"]`
  check('25: the day’s page has the bare session’s line', !!(await h.$(`${line}[data-bare]`)))
  for (const look of ['dark', 'paper']) (await theme(look), await h.screenshot({ path: `${SHOT}/25-day-page-${look}.png` }))
  // The day's boxes under the writing share one left edge, with a real gap between each: the Sessions box stood an
  // edge further in than Weather and "On this day", its heading pressed under the Weather box (the owner, 13 Dec).
  // And the banner, the writing's sheet and the rule over "Coming back to you" have that edge and width too: the writing
  // and the rule stood 8px in from the banner and Weather on both sides (the owner, 14 Dec: "back to inconsistent content
  // width").
  const sheet = await h.evaluate(() => ['[data-day-title]', '[data-day-write]', '[data-day-back]']
    .map((sel) => { const one = document.querySelector(sel); const box = sel === '[data-day-title]' ? one?.closest('.mf-over-host') : one; return box ? `${sel} ${Math.round(box.getBoundingClientRect().left)}-${Math.round(box.getBoundingClientRect().right)}` : null })
    .filter(Boolean))
  check('25: the banner, the writing and the rule over what comes back share one left and right edge', sheet.length >= 3 && new Set(sheet.map((one) => one.split(' ')[1])).size === 1, JSON.stringify(sheet))
  const boxes = await h.evaluate(() => ['[data-day-session]', '[data-dated-this-day] section > div:last-child']
    .map((sel) => { const one = document.querySelector(sel); const box = sel === '[data-day-session]' ? one?.parentElement : one; return box ? box.getBoundingClientRect() : null })
    .filter(Boolean).map((at) => ({ left: Math.round(at.left), top: Math.round(at.top), bottom: Math.round(at.bottom) })))
  const gapUnder = boxes.length > 1 ? Math.min(...boxes.slice(1).map((at, i) => at.top - boxes[i].bottom)) : 0
  check('25: Sessions and On this day stand on one left edge, at least 32px apart (each box’s heading between)', boxes.length >= 2 && new Set(boxes.map((at) => at.left)).size === 1 && gapUnder >= 32, JSON.stringify(boxes))

  // --- Weather filled in by itself (the owner, 13 Dec: "why cant the app find it out on its own?"): with nothing turned
  // on, today's page asks MET Norway for the time zone's city (here the fake answer, light rain showers; the test Mac's
  // zone must not be UTC) and shows it as one mark and its word, credited in the tip. Nothing is offered to pick (the
  // owner, 14 Dec: "the app should figure it out instead of asking the user"): it was a row of five marks to choose from.
  const sky = async () => h.evaluate(() => ({ sky: document.querySelector('[data-day-sky]')?.getAttribute('data-day-sky'), from: document.querySelector('[data-day-sky]')?.getAttribute('data-sky-from') ?? '', word: document.querySelector('[data-sky-word]')?.textContent ?? '', picks: document.querySelectorAll('[data-day-sky] button[role="radio"], [data-day-sky] [data-sky-step]').length, credit: document.querySelectorAll('[data-sky-credit]').length }))
  let read = await sky()
  for (let i = 0; i < 20 && read.sky !== 'rain'; i++) (await wait(150), (read = await sky()))
  const placeOff = (await v('settings')).journalPlace === false
  // It stands in the banner, under the day's name, as its subtext (the owner, 14 Dec: "weather inside banner as subtext").
  const inBanner = await h.evaluate(() => { const title = document.querySelector('[data-day-title]'); const word = document.querySelector('[data-sky-word]'); if (!title || !word) return false; const [a, b] = [title.getBoundingClientRect(), word.getBoundingClientRect()]; return !!word.closest('.mf-over-host') && b.top >= a.bottom - 2 && (Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2) < 4 || Math.abs(a.left - b.left) < 4) })
  check('weather: with “Where you wrote it” off, today’s page fills in rainy by itself as one mark and its word, from MET Norway, under the day’s name in the banner, with nothing to pick and no credit line', inBanner && placeOff && read.sky === 'rain' && read.from === 'met' && /rain/i.test(read.word) && read.picks === 0 && read.credit === 0, JSON.stringify({ ...read, placeOff }))
  await h.click(`${line} button`)
  await h.waitForTimeout(300)
  await h.fill('[data-day-session-name]', 'Draft the conference talk')
  await h.keyboard.press('Enter')
  await h.waitForTimeout(800)
  const renamed = (await v('session-log:day', new Date().toLocaleDateString('en-CA'))).find((one) => one.id === now.id)
  check('25: named after, in its line', renamed?.title === 'Draft the conference talk', renamed?.title)
  // The same page shows the session twice, in Today by the hour and under Sessions: one name, one length, never
  // "Draft the talk · Done" over "Draft the conference talk · 1 min" (13 Dec frames).
  const twice = await h.evaluate((id) => ({
    hour: document.querySelector(`[data-line-session="${id}"]`)?.textContent?.trim() ?? '',
    list: document.querySelector(`[data-day-session="${id}"] button`)?.textContent?.trim() ?? '',
    rows: document.querySelectorAll(`[data-day-session="${id}"]`).length,
    hours: document.querySelectorAll(`[data-line-session="${id}"]`).length
  }), now.id)
  check('25: the session is one row under Sessions and one line in Today by the hour, never listed twice', twice.rows === 1 && twice.hours === 1, JSON.stringify(twice))
  const length = (text) => text.match(/· ((?:\d+ (?:min|h)|under a minute)[^·]*)$/)?.[1]?.trim()
  check('25: Today by the hour and Sessions give the session one name and one length', twice.hour.includes('Draft the conference talk') && !!length(twice.list) && length(twice.hour) === length(twice.list) && !/(\d+:\d+) to \1\b/.test(`${twice.hour} ${twice.list}`), JSON.stringify(twice))
  check('25: Go again after it is another bare session', (await v('session:last'))?.taskId === '', JSON.stringify(await v('session:last')))

  // --- 25: ⌃⌥⌘S from anywhere, pressed by its own path in main, with quick capture put away and with it up: ⌘K opens
  // on “Start focus”'s lengths where ⌘K in quick capture opens it (the main window's), and a length picked starts it.
  // Quick capture's window as the harness finds it (its page, no view): the carrying guides' window has no view in its
  // query either (guides.ts puts it after #), and sending to "the first with no view" reached that one instead.
  const boxUp = () => electron.evaluate(({ BrowserWindow }) => !!BrowserWindow.getAllWindows().find((one) => /\.html|^https?:/.test(one.webContents.getURL()) && !/[?&]view=/.test(one.webContents.getURL()))?.isVisible())
  for (const up of [false, true]) {
    if (up) await box.evaluate(() => window.api.showPrompt())
    else if (await boxUp()) await box.keyboard.press('Escape')
    await box.waitForTimeout(900)
    const was = await boxUp()
    await electron.evaluate(() => globalThis.haligtreeChords.get('⌃⌥⌘S')())
    await h.waitForTimeout(900)
    const asked = await h.$$eval('[role=dialog] button', (all) => all.map((one) => one.textContent.trim()).filter((t) => /^\d+ (min|h)/.test(t))).catch(() => [])
    const where = up ? 'with quick capture up' : 'with quick capture away'
    check(`25: the key anywhere opens ⌘K on the lengths to pick, ${where}`, was === up && ['25 min', '45 min', '1 h'].every((one) => asked.includes(one)), `${was} ${asked.join(' | ')}`)
    check(`25: quick capture is put away for it, as for its own ⌘K, ${where}`, !(await boxUp()))
    if (!up) {
      for (const look of ['dark', 'paper']) (await theme(look), await h.screenshot({ path: `${SHOT}/25-key-lengths-${look}.png` }))
      await h.keyboard.press('Escape')
      await h.keyboard.press('Escape')
      await h.waitForTimeout(400)
      continue
    }
    // ↵ on the first length starts it, as a length picked in ⌘K does.
    await h.keyboard.press('Enter')
    await h.waitForTimeout(1500)
    const keyed = await v('focus:now')
    check('25: a length picked from the key starts a session with no task, 25 minutes', keyed?.kind === 'focus' && keyed.taskId === '' && keyed.plannedMs === 25 * 60000, JSON.stringify(keyed && { kind: keyed.kind, task: keyed.taskId, ms: keyed.plannedMs }))
    check('25: its ⌘K is put away once picked', !(await h.$('[role=dialog]')))
    if (keyed) await v('session:abandon', keyed.id)
    await h.waitForTimeout(600)
  }

  // --- 33: Try it for 5 minutes, and 61: the Sessions panel.
  const task = (await v('tasks')).find((one) => one.status === 'open' && one.title && !one.recurrence)
  await c.send('task', task.id)
  await h.waitForTimeout(1500)
  check('33: the panel offers “Try it for 5 minutes”', !!(await h.$('text=Try it for 5 minutes')) && !(await h.$('text=Try it for 2 minutes')))
  await (await h.$('text=Start a new focus session') ?? await h.$('text=Start a focus session'))?.click()
  await h.waitForTimeout(700)
  const roomy = await h.evaluate(() => {
    const form = document.querySelector('[data-start-focus]')
    const island = form?.closest('.mf-island')?.getBoundingClientRect()
    const first = form?.querySelector('section')?.getBoundingClientRect()
    const starter = document.querySelector('[data-site-starter="@social"]')
    const line = starter ? parseFloat(getComputedStyle(starter).lineHeight) || 18 : 0
    const words = starter?.querySelector('.truncate')
    return { cut: words ? words.scrollWidth > words.clientWidth + 1 : true, inset: island && first ? Math.round(first.left - island.left) : -1, top: island && first ? Math.round(first.top - island.top) : -1, starter: starter?.textContent, starterTall: starter ? Math.round(starter.getBoundingClientRect().height) : 0, line, manage: !!document.querySelector('[data-manage-blocking]') }
  })
  check('61: the start form has room inside its island', roomy.inset >= 8 && roomy.top >= 8, JSON.stringify(roomy))
  check('61: the offer reads “Block Social media (8)”, on one line, not cut', /^Block Social media \(8\)/.test(roomy.starter ?? '') && roomy.starterTall <= 30 && !roomy.cut, `${roomy.starter} ${roomy.starterTall}px cut ${roomy.cut}`)
  check('60: “Manage” beside the sites', roomy.manage)
  for (const [w, hh] of [[900, 700], [1600, 1000]]) for (const name of ['paper', 'dark']) {
    await sized(w, hh)
    await theme(name)
    await (await h.$('[data-task-sessions]'))?.screenshot({ path: `${SHOT}/61-sessions-${w}-${name}.png` })
  }
  await sized(1100, 860)
  await h.click('[data-site-starter="@social"]')
  await h.waitForTimeout(700)
  const chip = await h.evaluate(() => { const name = document.querySelector('[data-site-chip="@social"] [data-site-group-name]'); return { name: name?.textContent, cut: name ? name.scrollWidth > name.clientWidth + 1 : true, count: document.querySelector('[data-site-chip="@social"] [data-site-group-count]')?.textContent, title: document.querySelector('[data-site-field]')?.closest('section')?.querySelector('h2')?.textContent } })
  check('61: on, it reads “Blocking” over “Social media, All 8 blocked”, not cut', chip.title === 'Blocking' && chip.name === 'Social media' && chip.count === 'All 8 blocked' && !chip.cut, JSON.stringify(chip))
  await (await h.$('[data-task-sessions]'))?.screenshot({ path: `${SHOT}/61-blocking-on.png` })
  await v('settings:set', { blockSites: [] })
  await c.go('inbox')
  await c.send('task', task.id)
  await h.waitForTimeout(1200)
  await h.waitForTimeout(400)

  // --- 33: and it runs five minutes.
  await h.click('text=Try it for 5 minutes')
  await h.waitForTimeout(1200)
  now = await v('focus:now')
  check('33: “Try it for 5 minutes” is a five minute session', now?.plannedMs === 5 * 60000 && now.taskId === task.id, String(now?.plannedMs))

  // --- 67: the goal in the bubble opens its task, at its Sessions part.
  await c.go('inbox')
  await h.waitForTimeout(800)
  await pill.waitForTimeout(2500)
  await pill.hover('[data-island]')
  await pill.waitForTimeout(500)
  check('67: the goal is a link with an arrow', !!(await pill.$('[data-session-goal="task"]')) && !!(await pill.$('[data-session-open]')))
  await pill.click('[data-session-goal="task"]')
  await h.waitForTimeout(1800)
  const landed = await h.evaluate(() => {
    const part = document.querySelector('[data-task-sessions]')?.getBoundingClientRect()
    return part ? { top: Math.round(part.top), seen: part.top >= 0 && part.top < window.innerHeight } : null
  })
  check('67: the task opens in the main window, its Sessions part in sight', landed?.seen === true, JSON.stringify(landed))

  // --- 60: Block the big three, with nothing in the list.
  await v('settings:set', { alwaysBlock: true, blockSites: [] })
  await electron.evaluate(() => void (globalThis.siteBlockFake = { app: 'com.google.Chrome', url: 'https://www.youtube.com/watch?v=1' }))
  await wait(3500)
  const away = await electron.evaluate(() => (globalThis.siteBlockAway ?? []).map((one) => one.url))
  check('60: with “Always block” on, YouTube is sent away though the list is empty', away.some((one) => String(one).includes('youtube.com')), away.join(','))
  await electron.evaluate(() => void (globalThis.siteBlockFake = { app: 'com.apple.finder' }))
  await c.send('task', task.id)
  await h.waitForTimeout(1200)
  await c.go('settings')
  await h.click('[data-section="Tasks"]').catch(() => {})
  await h.waitForTimeout(800)
  check('60: Settings has “Block the big three”, on', await h.$eval('[data-setting-title="Block the big three"] [role=switch]', (one) => one.getAttribute('aria-checked') === 'true' || one.dataset.state === 'checked').catch(() => false))
  check('60: the field says what is always blocked', !!(await h.$('[data-site-always]')))
  await (await h.$('[data-setting-title="Block the big three"]'))?.screenshot({ path: `${SHOT}/60-always.png` })
  await v('settings:set', { alwaysBlock: false })

  // --- 38, 29: a break: no ticking, one card, then Go again or Done for now.
  await v('session:end', (await v('focus:now')).id, '', false)
  await pill.waitForTimeout(1500)
  await pill.evaluate(() => (window.haligtreeHeard.length = 0))
  await v('break:start', null, 9000)
  await h.evaluate(() => window.api.showFocus(true))
  await pill.waitForTimeout(2500)
  check('38: no ticking in a break', !(await heard(pill)).some((one) => one.startsWith('clock-tick')), (await heard(pill)).join(','))
  const card = await pill.$eval('[data-break-moment]', (one) => ({ label: one.querySelector('[data-break-moment-label]')?.textContent, text: one.querySelector('[data-break-moment-open]')?.textContent })).catch(() => null)
  check('29: the break brings one card back, open to be read', !!card?.label && !!card?.text && (await island(pill)) === 'open', JSON.stringify(card))
  await (await pill.$('[data-island]'))?.screenshot({ path: `${SHOT}/29-break-card.png` })
  if (card) {
    await pill.click('[data-break-moment-skip]')
    await pill.waitForTimeout(400)
    check('29: and its × lets it go', !(await pill.$('[data-break-moment]')))
  }
  await pill.waitForTimeout(7500)
  const after = await pill.$$eval('[data-island-panel] button', (all) => all.map((one) => one.textContent.trim()).filter(Boolean))
  check('38: a break over offers “Go again” and “Done for now”', after.includes('Go again') && after.includes('Done for now'), after.join(' | '))
  await (await pill.$('[data-island]'))?.screenshot({ path: `${SHOT}/38-break-over.png` })
  await pill.hover("[data-island]")
  await pill.waitForTimeout(500)
  await pill.click('[data-island-panel] button:has-text("Done for now")', { timeout: 8000 })
  await pill.waitForTimeout(1500)
  check('38: “Done for now” ends it there', !(await v('focus:now')))

  // A notch stood in from here on, so the notch's ways and the rounded glow can be seen on any Mac: the bubble sits
  // under a notch wherever there is one (its one place since cut list #54), and the steps above are walked without.
  await electron.evaluate(() => { process.env.HALIGTREE_QA_NOTCH = '1' })
  // As a Mac tells the app when its screens change: the pill, open since the start, measures the notch again.
  await electron.evaluate(({ screen }) => void screen.emit('display-metrics-changed'))
  // --- 3, 49: the glow is never a full-screen window, and on a Mac's own screen it follows the corners.
  await h.evaluate(() => window.api.glow('done'))
  const glow = await windowOf('view=glow')
  await glow.waitForTimeout(300)
  const shown = await electron.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=glow'))
    return win && { fullscreenable: win.isFullScreenable(), fullscreen: win.isFullScreen(), simple: win.isSimpleFullScreen() }
  })
  check('3: the glow can never go full screen (no Space of its own)', shown && !shown.fullscreenable && !shown.fullscreen && !shown.simple, JSON.stringify(shown))
  const edge = await glow.$eval('.mf-glow', (one) => ({ rounded: one.hasAttribute('data-rounded'), inset: getComputedStyle(one).top, radius: getComputedStyle(one).borderTopLeftRadius, line: /0px 0px 0px 2px/.test(getComputedStyle(one).boxShadow) })).catch(() => null)
  check('49: on a Mac’s own screen the light reaches the very top, its top corners rounded as the screen’s, with no line to leave a gap', edge?.rounded && parseFloat(edge.inset) === 0 && parseFloat(edge.radius) >= 12 && !edge.line, JSON.stringify(edge))

  // --- 14, 17: under the notch.
  const tasked = await v('session:start', task.id, 'Under the notch', 25 * 60000)
  await h.evaluate(() => window.api.showFocus(true))
  await pill.waitForTimeout(2500)
  await pill.hover('[data-island]')
  await pill.waitForTimeout(700)
  await pill.hover('[data-span-pill]')
  await pill.waitForTimeout(1300)
  const tip = await pill.evaluate(() => {
    const one = document.querySelector('[data-slot=tooltip-content]')
    const span = document.querySelector('[data-span-pill]')?.getBoundingClientRect()
    return one && span ? { side: one.getAttribute('data-side'), top: Math.round(one.getBoundingClientRect().top), below: one.getBoundingClientRect().top >= span.bottom } : null
  })
  check('14: under the notch, a tip opens below, never into the notch', tip?.side === 'bottom' && tip.below, JSON.stringify(tip))
  await pill.screenshot({ path: `${SHOT}/14-notch-tip.png` })
  check('67: under the notch, the goal is a link too', !!(await pill.$('[data-notch-head] [data-session-goal="task"]')))
  // The session's sound, chosen on the card (the owner, 20 Dec: "would be convenient if i could select sounds from here too").
  await pill.mouse.move(170, 60)
  await pill.click('[data-session-sounds]')
  await pill.waitForSelector('[data-session-sounds-in]', { timeout: 3000 }).catch(() => {})
  await pill.waitForTimeout(500)
  await pill.screenshot({ path: `${SHOT}/sounds-on-card.png` })
  const cut = await pill.evaluate(() => [...document.querySelectorAll('[data-session-sound]')].filter((one) => { const box = one.getBoundingClientRect(); return box.right > innerWidth || box.bottom > innerHeight || one.scrollWidth > one.clientWidth }).map((one) => one.textContent))
  const other = await pill.evaluate(() => document.querySelector('[data-session-sound][aria-pressed="false"]:not([data-session-sound="off"])')?.getAttribute('data-session-sound'))
  await pill.click(`[data-session-sound="${other}"]`)
  await pill.waitForTimeout(400)
  const picked = await v('settings')
  await pill.click('[data-session-sound="off"]')
  await pill.waitForTimeout(400)
  const silent = await v('settings')
  check('The card picks the session’s sound, and “Off” stops it, every choice whole on the card', !!other && picked.sessionTickSound === other && picked.sessionTick === true && silent.sessionTick === false && !cut.length, JSON.stringify({ other, picked: picked.sessionTickSound, silent: silent.sessionTick, cut }))
  await pill.click(`[data-session-sound="${fresh.sessionTickSound ?? 'wall'}"]`)
  await pill.click('[data-session-sounds]')
  // Under the notch or floating free, switched in the pill's own menu (the owner, 20 Dec: "what happened to the switch to
  // notch?"), and the pill leaves the notch's middle clear at the width the Mac gives it.
  const sits = () => electron.evaluate(() => globalThis.pillPlaced)
  const wing = await pill.evaluate(() => Math.round(document.querySelector('[data-island]').getBoundingClientRect().width))
  const menuLine = async (name) => {
    await pill.click('[data-island]', { button: 'right', position: { x: 20, y: 12 } })
    const menu = await windowOf('view=menu')
    const line = menu.getByRole('menuitem', { name })
    await line.waitFor({ timeout: 4000 }).catch(() => {})
    await pill.waitForTimeout(400)
    const said = await menu.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((one) => `${one.textContent.trim()}${one.querySelector('.lucide-check') ? ' ✓' : ''}`))
    await menu.screenshot({ path: `${SHOT}/pill-menu-${name.toLowerCase().replaceAll(' ', '-')}.png` })
    await line.click({ timeout: 3000 }).catch(() => {})
    await pill.waitForTimeout(1200)
    return said
  }
  const lines = await menuLine('Floating free')
  const free = { ...(await sits()), kept: (await v('settings')).pillSits }
  await pill.screenshot({ path: `${SHOT}/pill-free.png` })
  const again = await menuLine('Under the notch')
  const back = await sits()
  check('The pill’s menu sends it from the notch to floating free and back, the one in use ticked', lines.includes('Finish it and its task') && lines.includes('Under the notch ✓') && again.includes('Floating free ✓') && free.notch === 0 && free.kept === 'free' && free.at.y > 0 && back.notch > 0,
    JSON.stringify({ lines, again, free, back }))
  check('Under the notch it is as wide as the notch and a wing at each side', back.notchWidth === 200 && wing >= 200 + 124, JSON.stringify({ wing, notch: back.notchWidth }))
  // Woken: put back where it sits and laid out again.
  await electron.evaluate(() => void (globalThis.pillPlaced = null))
  await electron.evaluate(({ powerMonitor }) => powerMonitor.emit('resume'))
  await pill.waitForTimeout(600)
  const placed = await electron.evaluate(() => globalThis.pillPlaced)
  check('17: on waking, the pill is put back beside the notch', !!placed && placed.notch > 0, JSON.stringify(placed))
  await v('session:cancel', tasked)
  await pill.waitForTimeout(1500)

  check('no errors', c.errors.length === 0, c.errors.slice(0, 5).join(' | '))
} catch (error) {
  check('ran to the end', false, String(error?.stack ?? error).slice(0, 600))
} finally {
  await c.close()
}
done()
