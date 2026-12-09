// Someone who reads the app large: Settings' size at 150%, a small 900 by 700 window, dark. They walk their tabs (Home,
// Tasks, Inbox), Tasks' Today and its other lists, the Journal's Day, Week, Month and Year, and right-click a task to
// give it a day, then do the same at 100%. Every word they meet is whole, and nothing floating sits on what they read.
// Work list 111 (tab names under their ✕), 112 (Tasks' row over the first task, "Projec" past the window), 116 (the
// Journal's Day / Week / Month / Year over the calendar), 118 (the task menu's "Tomorr…" and "Next w…").
import { checks } from './harness.mjs'
import { pastArrival, sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const shots = process.env.QA_SHOTS
const c = await sandbox({ width: 1280, height: 860, at: '14:10' })
const { h, v, go } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => { if (shots) await h.screenshot({ path: `${shots}/${name}.png` }).catch(() => {}) }

// The open tab: its name whole (its words no wider than their box) and clear of its ✕.
const tabFits = () => h.evaluate(() => {
  const tab = document.querySelector('[data-tab-on]')
  const name = tab?.querySelector('[data-tab-name]')
  const words = name?.firstElementChild
  const close = tab?.querySelector('[data-tab-close]')
  if (!tab || !name || !words || !close) return { said: null }
  const w = words.getBoundingClientRect()
  const n = name.getBoundingClientRect()
  const x = close.getBoundingClientRect()
  return { said: words.textContent.trim(), words: Math.round(w.width), box: Math.round(n.width), whole: w.width <= n.width + 0.5, clear: n.right <= x.left + 0.5 }
})

// The page's switch (floating at the foot, or standing at the top): every tab inside the window and its pane, each word
// whole; floating, it is at the foot (never lifted over "New") and touches nothing the page shows above the fade.
const switchFits = (cover) => h.evaluate((cover) => {
  const floating = document.querySelector('[data-float-switch]')
  const inline = document.querySelector('[data-float-inline]')
  const own = floating ?? inline
  if (!own) return { found: false }
  const pane = (inline ?? document.querySelector('[data-pane]'))?.closest('[data-pane]')?.getBoundingClientRect() ?? document.querySelector('[data-pane]')?.getBoundingClientRect()
  const r = own.getBoundingClientRect()
  const tabs = [...own.querySelectorAll('[role="tab"]')]
  const cut = tabs.filter((one) => {
    const t = one.getBoundingClientRect()
    return one.scrollWidth > one.clientWidth + 1 || t.right > innerWidth + 0.5 || t.left < -0.5 || (pane && (t.right > pane.right + 0.5 || t.left < pane.left - 0.5))
  }).map((one) => one.textContent.trim())
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  const fresh = document.querySelector('[data-new]')?.getBoundingClientRect()
  const onNew = !!floating && !!fresh && fresh.width > 0 && r.left < fresh.right && r.right > fresh.left && r.top < fresh.bottom && r.bottom > fresh.top
  // What it may not sit on: the page's own rows and cells, where they are drawn sharp (above the foot's fade).
  const sharp = pane ? pane.bottom - 4.5 * rem : innerHeight
  const under = floating ? [...document.querySelectorAll(cover)].filter((one) => {
    const t = one.getBoundingClientRect()
    return t.width > 0 && t.top < r.bottom && t.bottom > r.top && Math.max(t.top, r.top) < sharp && t.left < r.right && t.right > r.left
  }).map((one) => (one.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30)) : []
  return { found: true, how: floating ? 'floating' : 'at the top', cut, onNew, under: under.slice(0, 4) }
}, cover)

// The task menu's "When" and "Priority" picks: each word inside its own tile.
const pickFits = () => h.evaluate(() => [...document.querySelectorAll('[data-slot="context-menu-content"] [role="menuitemradio"]')].map((tile) => {
  const word = [...tile.querySelectorAll('span')].at(-1)
  if (!word) return null
  const w = word.getBoundingClientRect()
  const t = tile.getBoundingClientRect()
  return { said: word.textContent.trim(), cut: word.scrollWidth > word.clientWidth + 1 || w.left < t.left - 0.5 || w.right > t.right + 0.5 }
}).filter(Boolean))

const rightClickTask = async () => {
  const one = h.locator('[data-task-row]').first()
  await one.scrollIntoViewIfNeeded()
  const box = await one.boundingBox()
  await h.mouse.click(box.x + 30, box.y + 10, { button: 'right' })
  await wait(500)
}

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await pastArrival(h)
  await h.keyboard.press('Escape'); await wait(200)

  // At 100%, light: an everyday right-click on a task.
  await go('today'); await wait(900)
  await rightClickTask()
  const small = await pickFits()
  await shot('fit-menu-100')
  check('at 100%, the task menu shows its date picks whole ("Tomorrow", "Next week")', small.length >= 5 && !small.some((one) => one.cut), JSON.stringify(small))
  await h.keyboard.press('Escape'); await wait(300)

  await v('settings:set', { interfaceSize: 150 })
  await c.look('dark')
  await c.size(900, 700)
  await wait(600)

  // The tabs they keep: each name whole beside its ✕.
  const names = []
  for (const id of ['home', 'today', 'inbox']) {
    await go(id); await wait(800)
    await h.keyboard.press('Escape'); await wait(200)
    const tab = await tabFits()
    names.push(tab)
    await shot(`fit-tab-${id}`)
  }
  check('at 150%, each open tab shows its whole name, the ✕ beside it', names.every((one) => one.said && one.whole && one.clear), JSON.stringify(names))

  // Tasks: every list's switch whole, inside the pane, and never on a task.
  const lists = []
  for (const id of ['today', 'upcoming', 'later', 'routines', 'alltasks']) {
    await go(id); await wait(900)
    await h.keyboard.press('Escape'); await wait(200)
    const fit = await switchFits('[data-task-row], form.list-box')
    lists.push({ id, ...fit })
    if (id === 'today') await shot('fit-tasks-today')
  }
  check('at 150%, Tasks\' Today / Upcoming / Later / Routines / All / Projects row is whole and inside the page', lists.every((one) => one.found && !one.cut.length), JSON.stringify(lists.map(({ id, how, cut }) => ({ id, how, cut }))))
  check('at 150%, that row never sits on a task or on "New"', lists.every((one) => !one.under?.length && !one.onNew), JSON.stringify(lists.filter((one) => one.under?.length || one.onNew)))

  // A right-click on a task at 150% too.
  await go('today'); await wait(800)
  await rightClickTask()
  const large = await pickFits()
  await shot('fit-menu-150')
  check('at 150%, the task menu shows its date picks whole', large.length >= 5 && !large.some((one) => one.cut), JSON.stringify(large))
  await h.keyboard.press('Escape'); await wait(300)

  // The Journal's four pages: the switch on none of their words or the calendar's days.
  const pages = []
  for (const id of ['day', 'weekpage', 'monthpage', 'yearpage']) {
    await go(id); await wait(900)
    await h.keyboard.press('Escape'); await wait(200)
    const fit = await switchFits('[data-page-scroll] h1, [data-page-scroll] h2, [data-page-scroll] h3, [data-page-scroll] p, [data-page-scroll] td, [data-page-scroll] [role="gridcell"], [data-page-scroll] li, [data-page-scroll] button')
    pages.push({ id, ...fit })
    await shot(`fit-journal-${id}`)
  }
  check('at 150%, the Journal\'s Day / Week / Month / Year switch is whole and covers none of the page', pages.every((one) => one.found && !one.cut.length && !one.under.length && !one.onNew), JSON.stringify(pages))

  const errors = c.errors.filter((one) => /PAGEERROR|TypeError|Cannot read/i.test(one))
  check('no page errors', errors.length === 0, errors.slice(0, 2).join(' | '))
} catch (error) {
  await shot('fit-crash')
  check('ran to the end', false, String(error).slice(0, 400))
} finally {
  await c.close()
  done()
}
