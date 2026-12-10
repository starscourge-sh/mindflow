// The focus pill opens whole when it sits against the screen's bottom edge (the user, 17 Nov: put at the bottom
// right, its lower half was cut off by the screen as it opened). Its place is kept as the app's own while the window
// stays parked (HALIGTREE_QA_VIRTUAL): put at the bottom right, pointed at, it rises to show whole inside the work
// area, and shuts back to the place it was put. It glides there (26 Nov: "it feels as if the position of the pill jumps as
// i move my cursor about, it may have something to do with the tooltip coming up"): read every 50 ms as it opens, the
// window never steps more than half its rise at once. Open, the pointer goes across every button of it, resting on
// each until its tip is up: the window's top and height, and the pill's top inside it, stay the same to the pixel.
// Then an everyday user keeping it in the bottom right (3 Dec): a long task name in its last minute keeps its room
// beside “+10 min”, and a blocked site's notice opens above the pill, whole on screen.
//   QA_ARGS=--sandbox QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/pill-edge.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
process.env.HALIGTREE_QA_VIRTUAL ??= '1'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800 })
const { electron, v, errors } = c
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const windowOf = async (part) => {
  for (let i = 0; i < 60; i++) {
    const found = electron.windows().find((one) => one.url().includes(part))
    if (found) return found
    await wait(200)
  }
  throw new Error(`no window ${part}`)
}
const placed = () => electron.evaluate(({ BrowserWindow, screen }) => {
  const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=focus'))
  const box = win.getBounds()
  return { box, area: screen.getDisplayMatching(box).workArea }
})
try {
  await v('settings:set', { sounds: false, hintRate: 0, countIn: false, focusShows: 'bubble', pillSits: 'free' })
  // Started as a person starts one: ⌘K, "Start focus…", its first length.
  await c.go('today')
  await c.h.keyboard.press('Meta+k'); await wait(700)
  await c.h.keyboard.type('start focus'); await wait(500)
  await c.h.click('[role=dialog] button:has-text("Start focus…")'); await wait(500)
  await c.h.focus('[role=dialog] input'); await c.h.keyboard.type('25'); await wait(300)
  await c.h.keyboard.press('Enter'); await wait(1500)
  const pill = await windowOf('view=focus')
  await wait(2500)
  // At rest first: it opens for a moment as a session begins.
  for (let i = 0; i < 40 && (await placed()).box.height > 110; i++) await wait(250)
  // Put at the bottom right of its screen, as by hand.
  const home = await electron.evaluate(({ BrowserWindow, screen }) => {
    const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=focus'))
    const { workArea } = screen.getDisplayMatching(win.getBounds())
    const box = win.getBounds()
    // By its resting height (70): it may be open for a moment as a session begins.
    const to = { x: workArea.x + workArea.width - box.width - 8, y: workArea.y + workArea.height - 70 - 8 }
    win.setPosition(to.x, to.y)
    return to
  })
  /** The window's top and height, and the pill's top inside it, every 50 ms for `ms` while `act` runs (at most 200 reads). */
  const watch = async (ms, act) => {
    const seen = []
    let going = true
    const reading = (async () => {
      while (going && seen.length < 200) {
        const { box } = await placed()
        const inside = await pill.evaluate(() => Math.round(document.querySelector('[data-island]')?.getBoundingClientRect().top ?? -1)).catch(() => -1)
        seen.push({ y: box.y, h: box.height, inside })
        await wait(50)
      }
    })()
    await act()
    await wait(ms)
    going = false
    await reading
    return seen
  }
  const rising = await watch(1400, () => pill.hover('[data-island]'))
  const open = await placed()
  const bottom = open.box.y + open.box.height
  check('opened, it is taller than at rest', open.box.height > 110, JSON.stringify(open.box))
  check('opened at the bottom edge, it shows whole inside the screen', open.box.y >= open.area.y && bottom <= open.area.y + open.area.height, JSON.stringify(open))
  const rise = home.y - open.box.y
  const stride = Math.max(0, ...rising.slice(1).map((one, i) => Math.abs(one.y - rising[i].y)))
  check('it glides up as it opens, never jumps', rise > 0 && stride <= rise / 2, JSON.stringify({ rise, stride, ys: rising.map((one) => one.y) }))
  // Across every button, as a person reads what each does: the pill keeps its place and size the whole way.
  const buttons = await pill.locator('[data-island-panel] button:visible').all()
  check('the open pill has its buttons', buttons.length >= 3, String(buttons.length))
  const still = await watch(0, async () => {
    for (const one of buttons) {
      await one.hover().catch(() => {})
      await wait(900)
    }
  })
  const ys = new Set(still.map((one) => one.y))
  const hs = new Set(still.map((one) => one.h))
  const insides = new Set(still.filter((one) => one.inside >= 0).map((one) => one.inside))
  check('across every button and its tip, the window top never moves', ys.size === 1, JSON.stringify([...ys]))
  check('across every button and its tip, the window keeps one height', hs.size === 1, JSON.stringify([...hs]))
  check('across every button and its tip, the pill keeps its place in its window', insides.size === 1, JSON.stringify([...insides]))
  await pill.mouse.move(-40, -40)
  await wait(2500)
  const shut = await placed()
  check('shut, it is back where it was put', shut.box.y === home.y && shut.box.x === home.x, JSON.stringify({ shut: shut.box, home }))

  // An everyday user who keeps the pill in the bottom right (3 Dec, "cuttoff bottom right"): a task with a long name in
  // its last minute, and a blocked site's notice. The name is never cut to a letter beside “+10 min” ("r…"), and the
  // notice opens above the pill, whole on screen, instead of running off the screen's foot.
  await v('settings:set', { focusTools: true, siteBlock: true, blockSites: ['x.com'], quietStart: '03:00', quietEnd: '03:01' })
  const long = 'Read the chapter on spaced repetition and write the summary'
  const made = await v('task:add', long)
  await v('session:start', made?.id ?? made, long, 50_000)
  await wait(2500)
  for (let i = 0; i < 40 && (await placed()).box.height > 110; i++) await wait(250)
  const rest = await pill.evaluate(() => {
    const goal = document.querySelector('[data-session-goal]')
    return { name: Math.round(goal?.getBoundingClientRect().width ?? 0), chip: !!document.querySelector('[data-more-chip]'), track: !!document.querySelector('[aria-label="The session so far"]') }
  })
  check('in its last minute the pill offers “+10 min”', rest.chip, JSON.stringify(rest))
  check('beside it the long task name keeps real room (never one letter and “…”)', rest.name >= 80, JSON.stringify(rest))
  check('the track gives way to the chip, not the name', !rest.track, JSON.stringify(rest))
  await electron.evaluate((_, f) => void (globalThis.siteBlockFake = f), { app: 'com.google.Chrome', url: 'https://www.x.com/home' })
  await wait(2600)
  const notice = await windowOf('view=nudge&at=pill')
  await notice.waitForTimeout(900)
  const sides = await electron.evaluate(({ BrowserWindow, screen }) => {
    const win = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('at=pill'))
    const pillWin = BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=focus'))
    return { win: win.getBounds(), pill: pillWin.getBounds(), area: screen.getDisplayMatching(pillWin.getBounds()).workArea }
  })
  const inside = await notice.$eval('[data-nudge="blocked"]', (one) => { const r = one.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right } }).catch(() => null)
  await electron.evaluate(() => void (globalThis.siteBlockFake = null))
  const card = inside && { top: sides.win.y + inside.top, bottom: sides.win.y + inside.bottom, left: sides.win.x + inside.left, right: sides.win.x + inside.right }
  const { area } = sides
  check('the blocked notice came up', !!card, JSON.stringify(sides))
  check('the notice is whole on screen, foot and sides', card && card.top >= area.y && card.bottom <= area.y + area.height && card.left >= area.x && card.right <= area.x + area.width, JSON.stringify({ card, area }))
  // The bubble is the band 8 to 50 down its window.
  check('it opens above the pill, clear of it', card && card.bottom <= sides.pill.y + 8, JSON.stringify({ card, pill: sides.pill }))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (error) {
  check('the probe ran to its end', false, error.message)
} finally {
  await c.close()
  done()
}
