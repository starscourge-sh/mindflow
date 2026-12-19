// The Journal and the digests laid out for one board (the owner, 18 Dec: "create a contact sheet/artifact that covers
// all the journeys of each digest. including the version right after a startover or at the beginning of a book ...
// maybe the trick is to lay them all out on a board or one artifact page and then judge the system as a whole").
// A capture walk, not a check: it takes pictures and judges nothing beyond "it got there". Not in qa/standing.txt.
//
// Every picture is reached through the screen, as a person gets there: the sidebar, the Day/Week/Month/Year switch,
// the mouse wheel, a digest's ticket on Home or ⌘K, → through its pages, “Finish”; “Start fresh…” held in Settings;
// “New book…” named in the book menu. The main window only, by page.screenshot, 1440 by 900 unless said.
//
// Situations, each its own part (one part fits inside qa/solo.sh's 600 s; all of them together do not):
//   QA_ONLY=full     the lived-in example book (the sandbox), a Sunday evening at 19:30, the day a week's digest arrives
//   QA_ONLY=fresh    the same book right after “Start fresh…” (Settings › Your book, held to confirm)
//   QA_ONLY=newbook  day one of a new empty book: a first launch, the welcome left, then “New book…” from the book menu
//   QA_ONLY=looks    the full book again, Day and the week's digest only: once in the dark look (Settings › Appearance),
//                    once in a 1000-wide window
// "A few weeks in" is not captured: no way to make one through the screen in a run. It needs weeks of days written
// one by one, each its own launch on a moved clock, far past 600 s; set up behind the app's back it would break the
// rule that tests set up like a person (AGENTS.md).
//
// For each situation: Home as the person lands, then the Journal's Day, Week, Month and Year pages (each at its top,
// then a screen at a time down to its end when longer than the window), then the week's, month's and year's digests,
// opened from Home's ticket when it is there and from ⌘K when not, from the opening to the last page and past
// “Finish”. A digest that cannot open is pictured as the person sees it instead.
//
//   qa/run-one.sh out-x journal-board QA_ONLY=full QA_SHOTS=/some/folder SOLO_MAX=600
//   (then QA_ONLY=fresh, QA_ONLY=newbook and QA_ONLY=looks into the same folder)
//
// Pictures are named <number>-<situation>-<journey>-<step>.png. The number's first digit is the situation's place on
// the board (1 full, 2 kept for a few weeks in, 3 fresh, 4 new book, 5 dark, 6 narrow), so the parts can run in any
// order into one folder and still sort into board order. shots.json in the same folder lists every picture
// {file, situation, journey, step, caption} in board order; each part replaces only its own entries and pictures.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { pastArrival, sandbox } from './sandbox-lib.mjs'

// Hal AI on, as a stand-in in main (main/write.ts), as qa/digests.mjs has it: the week's draft page is there as a
// person with it has it.
process.env.HALIGTREE_QA_CAPS ??= 'ai'
const PART = process.env.QA_ONLY ?? 'full'
const SHOTS = process.env.QA_SHOTS || join(process.cwd(), 'qa/local.noindex/journal-board')
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const STARTED = Date.now()
// Stops taking pictures in time to close cleanly inside solo.sh's 600 s.
const late = () => Date.now() - STARTED > 540_000
const WIDTH = 1440, HEIGHT = 900
// The day and hour every part runs at: a Sunday evening, as qa/digests.mjs, so the week's digest is due.
const WHEN = { at: '19:30', weekday: 0 }

const BASE = { full: 1000, fresh: 3000, newbook: 4000, dark: 5000, narrow: 6000 }
const NAMED = {
  full: 'Full book',
  fresh: 'After “Start fresh…”',
  newbook: 'New book, day one',
  dark: 'Full book, dark look',
  narrow: 'Full book, 1000 wide'
}
const PARTS = { full: ['full'], fresh: ['fresh'], newbook: ['newbook'], looks: ['dark', 'narrow'] }

let s = null, h = null
const wait = (ms) => h.waitForTimeout(ms)

// ---- The board: numbered pictures and shots.json ----
const board = join(SHOTS, 'shots.json')
const entries = []
const count = {}
const save = () => {
  const mine = new Set(entries.map((one) => one.situation))
  const old = existsSync(board) ? JSON.parse(readFileSync(board, 'utf8')) : []
  writeFileSync(board, JSON.stringify([...old.filter((one) => !mine.has(one.situation)), ...entries].sort((a, b) => a.file.localeCompare(b.file)), null, 2) + '\n')
}
// A part run again replaces its own pictures: the old ones of its situations go first, and their lines in shots.json.
for (const sit of PARTS[PART] ?? []) {
  for (const file of readdirSync(SHOTS)) if (file.startsWith(`${String(BASE[sit]).slice(0, 1)}`) && file.includes(`-${sit}-`) && file.endsWith('.png')) rmSync(join(SHOTS, file))
  if (existsSync(board)) writeFileSync(board, JSON.stringify(JSON.parse(readFileSync(board, 'utf8')).filter((one) => one.situation !== sit), null, 2) + '\n')
}
const shot = async (sit, journey, step, caption) => {
  if (late()) return null
  count[sit] = (count[sit] ?? 0) + 1
  const file = `${BASE[sit] + count[sit]}-${sit}-${journey}-${step}.png`
  const ok = await h.screenshot({ path: join(SHOTS, file), timeout: 10000 }).then(() => true, (error) => (console.log(`picture ${file} not taken: ${error.message.split('\n')[0]}`), false))
  if (!ok) return null
  const entry = { file, situation: sit, journey, step, caption: `${NAMED[sit]} · ${caption}` }
  entries.push(entry)
  save()
  return entry
}

// ---- Ways in, as a person takes them ----
const pageOn = () => h.evaluate(() => [...document.querySelectorAll('[data-page]')].filter((one) => one.checkVisibility({ visibilityProperty: true }) && one.getBoundingClientRect().height > 100).map((one) => one.getAttribute('data-page')))
const until = async (want) => { for (let i = 0; i < 40; i++) { if ((await pageOn()).includes(want)) return true; await wait(200) } return false }
// ⌘K, the words typed; the row named by them, or null when ⌘K has none (Esc is left to the caller, after its picture).
const cmdk = async (words) => {
  await h.keyboard.press('Meta+k'); await wait(600)
  await h.keyboard.type(words); await wait(900)
  const row = h.locator('div[aria-label="Search"] button', { hasText: words }).first()
  return (await row.count()) ? row : null
}
// A sidebar row by its name; ⌘K and ↵ when the sidebar does not show it.
const side = async (name) => {
  const row = h.locator('aside [data-side-row]', { hasText: new RegExp(`^${name}`) }).first()
  if (await row.isVisible().catch(() => false)) { await row.click(); await wait(1300); return 'the sidebar' }
  await h.keyboard.press('Meta+k'); await wait(600)
  await h.keyboard.type(name); await wait(900)
  await h.keyboard.press('Enter'); await wait(1300)
  return '⌘K'
}
const tab = async (name) => { await h.getByRole('tab', { name, exact: true }).locator('visible=true').first().click(); await wait(1200) }
// Settings, as its menu line opens it (⌘, never reaches the Mac's menu bar from a probe), as qa/week-walk.mjs does.
const openSettings = async () => {
  await h.keyboard.press('Escape')
  await s.electron.evaluate(({ Menu }) => {
    const find = (items) => { for (const item of items) { if (item.label === 'Settings…') return item; const deeper = item.submenu && find(item.submenu.items); if (deeper) return deeper } }
    find(Menu.getApplicationMenu()?.items ?? [])?.click()
  })
  await until('settings')
  await wait(500)
}

// ---- A Journal page: its top, then a screen at a time to its end ----
// The page's own scroller: the tallest box inside the page on show that scrolls and has more than it shows.
const reading = (want) => h.evaluate((want) => {
  const page = [...document.querySelectorAll(`[data-page="${want}"]`)].find((one) => one.checkVisibility({ visibilityProperty: true }))
  if (!page) return null
  let best = null
  for (const el of [page, ...page.querySelectorAll('*')]) {
    if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY) || el.scrollHeight <= el.clientHeight + 8) continue
    if (!best || el.clientHeight > best.clientHeight) best = el
  }
  if (!best) return { top: 0, below: 0, client: innerHeight, x: innerWidth / 2, y: innerHeight / 2 }
  const r = best.getBoundingClientRect()
  return { top: Math.round(best.scrollTop), below: Math.round(best.scrollHeight - best.scrollTop - best.clientHeight), client: best.clientHeight, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + Math.min(r.height / 2, 300)) }
}, want)
const JOURNAL = { day: ['Day', 'day'], week: ['Week', 'weekpage'], month: ['Month', 'monthpage'], year: ['Year', 'yearpage'] }
const journalPage = async (sit, which, how) => {
  const [name, want] = JOURNAL[which]
  const came = await until(want)
  check(`${NAMED[sit]}: the Journal's ${name} page opens (${how})`, came, came ? '' : `on show instead: ${(await pageOn()).join(', ') || 'no page'}`)
  await wait(1500)
  let r = await reading(want)
  const long = !!r && r.below > 4
  await shot(sit, which, 'top', `Journal › ${name}, opened by ${how}; at its top${long ? '' : ' (all of it fits the window)'}`)
  if (!long) return
  // A screen at a time with the wheel, as a person reads down: pictures of up to four screens, then on to the end.
  for (let screen = 2; screen <= 40 && r.below > 4 && !late(); screen++) {
    await h.mouse.move(r.x, r.y)
    await h.mouse.wheel(0, Math.round(r.client * 0.85))
    await wait(1100)
    const next = await reading(want)
    if (!next || next.top === r.top) break
    r = next
    if (r.below <= 4) await shot(sit, which, 'end', `Journal › ${name}, scrolled to its end (screen ${screen})`)
    else if (screen <= 5) await shot(sit, which, `screen-${screen}`, `Journal › ${name}, screen ${screen} scrolling down (${r.below} px still below)`)
  }
}
const journal = async (sit, pages = ['day', 'week', 'month', 'year']) => {
  for (const which of pages) {
    if (late()) return
    if (which === 'day') await journalPage(sit, 'day', await side('Journal') === 'the sidebar' ? '“Journal” in the sidebar' : '⌘K “Journal”')
    else { await tab(JOURNAL[which][0]); await journalPage(sit, which, `the page's “${JOURNAL[which][0]}” switch`) }
  }
}

// ---- A digest, from where a person opens it to past its last page ----
// The way in, paging and holding are qa/digests.mjs's: its ticket on Home, else ⌘K; past the arrival with one click;
// held with P so nothing turns by itself; → to the end; “Finish” on the last page.
const WORDS = { week: 'Your week’s digest', month: 'Your month’s digest', year: 'Your year’s digest' }
const PERIOD = { week: 'The week’s digest', month: 'The month’s digest', year: 'The year’s digest' }
const atNow = () => h.evaluate(() => Number(document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-at') ?? -1))
const kindNow = () => h.evaluate(() => document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card') ?? '')
const pileTop = () => h.evaluate(() => document.querySelector('[data-wrap-page-area] [data-print-pile]')?.getAttribute('data-print-top') ?? null)
const digest = async (sit, period, { arrival }) => {
  if (late()) return
  const journey = `${period}-digest`
  const via = await side('Home')
  await wait(1200)
  // The ticket Home shows for that span (its art is marked with the span's id: week:…, month:…, year:…).
  const ticket = h.locator(`button:has([data-wrap-ticket^="${period}:"])`).first()
  let how
  if (await ticket.isVisible().catch(() => false)) {
    await ticket.scrollIntoViewIfNeeded().catch(() => {})
    await shot(sit, journey, 'ticket-on-home', `${PERIOD[period]}'s ticket on Home (Home opened from ${via}), before it is pressed`)
    await ticket.click()
    how = 'its ticket on Home'
  } else {
    const row = await cmdk(WORDS[period])
    await shot(sit, journey, 'cmdk', `No ticket for it on Home: ⌘K with “${WORDS[period]}” typed${row ? '' : ', and no row for it'}`)
    if (!row) {
      await h.keyboard.press('Escape'); await wait(500)
      check(`${NAMED[sit]}: ${PERIOD[period].toLowerCase()} pictured as the person meets it (⌘K offers no row)`, true)
      return
    }
    await row.click()
    how = '⌘K'
  }
  const opened = await h.waitForSelector('[data-wrap-card]', { timeout: 15000 }).then(() => true, () => false)
  if (!opened) {
    await wait(1500)
    await shot(sit, journey, 'not-opened', `${PERIOD[period]} chosen from ${how}: what shows instead of a digest`)
    check(`${NAMED[sit]}: ${PERIOD[period].toLowerCase()} pictured as the person meets it (it did not open)`, true)
    return
  }
  // The opening: its first moments always; on the full book in the light, its middle and late arrival too.
  const t0 = Date.now()
  for (const at of arrival ? [1500, 6000, 12000] : [1500]) {
    await wait(Math.max(0, at - (Date.now() - t0)))
    await shot(sit, journey, `opening-${at / 1000}s`, `${PERIOD[period]}, opened from ${how}: the opening at ${at / 1000} s`)
  }
  await pastArrival(h)
  await wait(1500)
  // Held with P, the pointer then off the card's controls so no tip stands over the pictures.
  const foot = await h.locator('[data-wrap-controls]').boundingBox().catch(() => null)
  if (foot) await h.mouse.move(foot.x + 6, foot.y + foot.height / 2)
  await h.keyboard.press('p'); await wait(300)
  await h.mouse.move(Math.round(s.width / 2), 3)
  await wait(500)
  const pages = []
  let prints = 0
  for (let i = 0; i < 40 && !late(); i++) {
    const at = await atNow(), kind = await kindNow() || 'page'
    const n = prints ? pages.length : pages.length + 1
    const entry = await shot(sit, journey, `page-${String(n).padStart(2, '0')}-${kind}${prints ? `-print-${prints + 1}` : ''}`, '')
    if (entry) entry.page = { n, kind, print: prints ? prints + 1 : 0 }
    if (!prints) pages.push(kind)
    const top = await pileTop()
    await h.keyboard.press('ArrowRight'); await wait(3200)
    if ((await atNow()) !== at) { prints = 0; continue }
    // A pile of prints takes → one print at a time before the page turns: each print is its own picture.
    const nowTop = await pileTop()
    if (top !== null && nowTop !== top && prints < 12) { prints++; continue }
    break
  }
  // Each page's caption says where it stands in the whole, now that the whole is known.
  for (const one of entries) if (one.page) {
    one.caption = `${NAMED[sit]} · ${PERIOD[period]}, opened from ${how}: page ${one.page.n} of ${pages.length} (${one.page.kind})${one.page.print ? `, print ${one.page.print} of its pile, by →` : ''}`
    delete one.page
  }
  save()
  check(`${NAMED[sit]}: ${PERIOD[period].toLowerCase()} walked from its opening to its last page (${pages.length} pages: ${pages.join(' ')})`, pages.length > 0)
  // Out by “Finish” on the last page (the ✕ where there is none), and what is left on screen after.
  const finish = h.locator('[data-wrap-foot] [data-wrap-finish]')
  const last = await finish.isVisible().catch(() => false)
  await (last ? finish : h.locator('[data-wrap-foot] [data-wrap-close]')).click({ timeout: 4000 }).catch(() => h.keyboard.press('Escape'))
  await wait(2500)
  await shot(sit, journey, 'after', `After ${last ? '“Finish”' : 'the ✕'} on the digest's last page: where the person is left`)
}

const situation = async (sit, { pages, periods = ['week', 'month', 'year'], arrival = false } = {}) => {
  const via = await side('Home')
  await wait(1500)
  await shot(sit, 'home', 'landing', `Home, opened from ${via}, where the person starts`)
  await journal(sit, pages)
  for (const period of periods) await digest(sit, period, { arrival })
}

// ---- The parts ----
const open = async (extra = {}) => {
  s = await sandbox({ width: WIDTH, height: HEIGHT, ...WHEN, ...extra })
  s.width = WIDTH
  h = s.h
  h.setDefaultTimeout(8000)
}
// A theme picked as a person picks it: Settings › Appearance, its tile. Gives back the tile worn before.
const wear = async (theme) => {
  await openSettings()
  await h.locator('[data-section="Appearance"]').first().click(); await wait(700)
  const was = await h.locator('[data-theme-tile][aria-pressed="true"]').first().getAttribute('data-theme-tile').catch(() => null)
  await h.locator(`[data-theme-tile="${theme}"]`).first().click(); await wait(1200)
  return was
}

try {
  if (!PARTS[PART]) throw new Error(`QA_ONLY=${PART} is not a part: full, fresh, newbook or looks`)

  if (PART === 'full') {
    await open()
    await situation('full', { arrival: true })
  }

  if (PART === 'looks') {
    await open()
    const was = await wear('dark')
    await situation('dark', { pages: ['day'], periods: ['week'] })
    await wear(was ?? 'paper')
    await s.size(1000, HEIGHT)
    s.width = 1000
    await situation('narrow', { pages: ['day'], periods: ['week'] })
  }

  if (PART === 'fresh') {
    await open()
    // Settings › Your book, “Start fresh…”, its plan read, then held to confirm, as qa/start-fresh.mjs does.
    await openSettings()
    await h.locator('[data-section="Your book"]').first().click(); await wait(600)
    await h.locator('[data-fresh-open]').click(); await wait(1200)
    const button = h.locator('[data-fresh-plan] button', { hasText: 'Hold to start fresh' })
    await button.scrollIntoViewIfNeeded(); await wait(400)
    await shot('fresh', 'start-fresh', 'plan', 'Settings › Your book, “Start fresh…” pressed: its plan, before the hold')
    const hold = await button.boundingBox()
    await h.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2); await h.mouse.down(); await wait(1500); await h.mouse.up()
    let ran = false
    for (let i = 0; i < 40 && !ran; i++) { await wait(200); ran = await h.evaluate(() => [...document.querySelectorAll('[role="status"]')].some((one) => /Started fresh/.test(one.textContent))) }
    check('After “Start fresh…”: held, it ran', ran)
    await shot('fresh', 'start-fresh', 'done', '“Hold to start fresh” held: what Settings shows as it finishes')
    await situation('fresh')
  }

  if (PART === 'newbook') {
    // A data folder of its own inside the run's (deleted with it), no sandbox: the app's first launch.
    process.env.QA_DATA = join(process.env.QA_DATA, 'newbook')
    mkdirSync(process.env.QA_DATA, { recursive: true })
    process.env.QA_ARGS = ''
    await open({ seeded: false })
    await h.waitForSelector('[data-intro], .mf-welcome', { timeout: 30000 }).catch(() => {})
    await wait(2500)
    await shot('newbook', 'welcome', 'first-launch', 'The app opened for the first time: the welcome')
    // Left as a person in a hurry leaves it: “Skip intro”, “Skip the welcome”, “Open my book”, and the tour skipped.
    for (let i = 0; i < 4; i++) {
      const intro = h.locator('[data-skip-intro]')
      if (await intro.isVisible().catch(() => false)) { await intro.click(); await wait(1200) }
      const skip = h.locator('[data-skip]').first()
      if (await skip.isVisible().catch(() => false)) { await skip.click(); await wait(1200) }
      const mine = h.getByRole('button', { name: /^Open my book/ })
      if (await mine.isVisible().catch(() => false)) { await mine.click(); await h.waitForSelector('.mf-welcome', { state: 'detached', timeout: 15000 }).catch(() => {}); break }
      await wait(1000)
    }
    await wait(2000)
    const tour = h.getByRole('button', { name: /^Skip/ }).first()
    if (await tour.isVisible().catch(() => false)) { await tour.click(); await wait(800) }
    // ⌘K's “New book…”, named in its row in Settings › Your book, the one place books are made. The switch restarts the app: the restart is caught here, as
    // qa/books.mjs catches it, and the app opened again on the new book with the arguments it was given.
    await s.electron.evaluate(({ app }) => {
      globalThis.__relaunched = null
      const children = process.mainModule.require('child_process')
      children.spawn = (_command, args) => (globalThis.__relaunched = args ?? [], { unref() {}, on() {}, kill() {} })
      app.relaunch = (options) => void (globalThis.__relaunched = options?.args ?? [])
      app.quit = () => void (globalThis.__quit = true)
      app.exit = () => void (globalThis.__quit = true)
    })
    await h.keyboard.press('Meta+k'); await wait(700)
    await h.keyboard.type('New book', { delay: 20 }); await wait(500)
    await h.keyboard.press('Enter'); await wait(1200)
    await shot('newbook', 'new-book', 'naming', 'Settings › Your book, from ⌘K “New book…”: the new book’s row takes its name')
    await h.keyboard.type('Second book', { delay: 20 }); await wait(300)
    await h.keyboard.press('Enter')
    let args = null
    for (let i = 0; i < 80 && !args; i++) { await wait(100); args = await s.electron.evaluate(() => globalThis.__relaunched).catch(() => null) }
    const book = (args ?? []).find((one) => one.startsWith('--book='))
    check('New book: ⌘K “New book…” named in Settings makes the book and goes into it', !!book, JSON.stringify(args))
    await s.close()
    if (book) {
      process.env.QA_ARGS = book
      await open({ seeded: false })
      await wait(2500)
      await situation('newbook')
    }
  }

  check(`${PART}: pictures saved for the board`, entries.length > 0, `${entries.length} in ${SHOTS}`)
  if (late()) check(`${PART}: finished inside the time`, false, 'stopped taking pictures at 540 s: what is missing is after the last picture in shots.json')
} catch (error) {
  check(`${PART}: ran`, false, error.stack?.split('\n').slice(0, 3).join(' < '))
} finally {
  if (s) await s.close().catch(() => {})
  console.log(`board: ${entries.length} pictures for ${PART}, listed in ${board}`)
}
done()
