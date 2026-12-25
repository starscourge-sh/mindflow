// Goals by time, as someone with a half marathon in July uses it: the day says what to do and what is next, the week is
// rearranged by hand and by keys, a month's line opens that goal's own day, and the year is moved by its checkpoints.
// For the standing goals walk: `goalsYear({ h, check, s })` starts anywhere and leaves its one goal behind it.
// It wants any day but a Sunday (`sandbox({ at, weekday })`): its session is moved to the day after, in the same week.
import { pathToFileURL } from 'node:url'
import { checks, until } from './harness.mjs'
import { iconMenu, sandbox } from './sandbox-lib.mjs'

const DAY = 864e5
const key = (at) => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`

export async function goalsYear({ h, check, s }) {
  const today = await h.evaluate(() => Date.now()).then((now) => new Date(new Date(now).setHours(12, 0, 0, 0)))
  const on = (n) => key(new Date(today.getTime() + n * DAY))
  const weekday = (today.getDay() + 6) % 7
  check('the walk runs on a day with another after it in its week', weekday !== 6)
  // Both checkpoints in one year, so the year they are moved in shows them both: near its end, that is the next one.
  const nextYear = Math.round((new Date(today.getFullYear() + 1, 0, 1, 12) - today) / DAY)
  const [five, ten] = nextYear > 45 ? [10, 40] : [nextYear + 10, nextYear + 40]
  const made = await h.evaluate(async ({ from, points, days }) => {
    const call = (...args) => window.api.haligtree(...args)
    const goal = await call('goal:new', 'Run a half marathon', points[1], from)
    const act = async (name, ...args) => (await call('goal:plan', goal, name, ...args)).made
    const [first, last] = [await act('addCheckpoint', '5 km without walking', points[0]), await act('addCheckpoint', 'The half marathon', points[1])]
    const easy = await act('addPractice', { name: 'Easy run', days, min: 40, at: null })
    return { goal, first, last, easy }
  }, { from: on(0), points: [on(five), on(ten)], days: [today.getDay()] })
  const plan = () => h.evaluate(async (goal) => (await window.api.haligtree('goals:plan'))[goal], made.goal)
  const view = async (name) => { await h.getByRole('tab', { name, exact: true }).click(); await h.locator(`[data-goal-span="${name.toLowerCase()}"]`).waitFor() }
  const said = (text) => h.getByText(text, { exact: false }).first().waitFor({ timeout: 4000 }).then(() => true, () => false)
  const undo = () => h.keyboard.press('Meta+z')

  // An everyday user: what is there to do today, and what is it for?
  await s.go('goals')
  await view('Day')
  const row = h.locator(`[data-goal-row="${made.goal}"]`)
  check('Day names today’s session and the checkpoint that comes next', await row.innerText().then((text) => /Easy run/.test(text) && /5 km without walking/.test(text) && / in \d+ (day|week|month)s/.test(text)))
  await row.getByRole('checkbox', { name: 'Easy run' }).click()
  check('ticked, the day says what it came to', await said('Done: Easy run, 40 min') && await h.locator('[data-goal-facts]', { hasText: '40 min of it done' }).waitFor({ timeout: 4000 }).then(() => true, () => false))
  await undo()
  await h.waitForFunction((id) => document.querySelector(`[data-goal-row="${id}"] [role=checkbox]`)?.getAttribute('aria-checked') === 'false', made.goal)
  // A first-timer goes a day on and finds nothing to do: the day says when the work is, and the way back is one key.
  await h.keyboard.press('ArrowRight')
  check('a day with nothing says so, and what comes after it', await h.locator('[data-goal-span=day]').innerText().then((text) => /Nothing (for a goal )?on /.test(text) && /Easy run/.test(text)))
  await h.keyboard.press('t')
  check('T comes back to today', await h.locator('[data-goal-span]').getAttribute('data-goal-day') === on(0))

  // The week moved about by hand: this week alone changes, and one press takes it back.
  await view('Week')
  const card = (n) => h.locator(`[data-goal-cell="${made.goal}/${on(n)}"] [data-goal-card]`)
  await card(0).scrollIntoViewIfNeeded()
  const [a, b] = [await card(0).boundingBox(), await h.locator(`[data-goal-cell="${made.goal}/${on(1)}"]`).boundingBox()]
  await h.mouse.move(a.x + a.width / 2, a.y + 12)
  await h.mouse.down()
  await h.mouse.move(b.x + b.width / 2, b.y + 14, { steps: 12 })
  check('carried, the card says where it goes', await said('this week only'))
  await h.mouse.up()
  await card(1).waitFor()
  check('let go, the card stands on its new day, and only this week is different', await card(0).count() === 0 && await plan().then((now) => Object.keys(now.practices[0].odd).length === 1 && now.practices[0].days.join() === String(today.getDay())))
  await undo()
  await card(0).waitFor()
  // A power user: the same with ⌥→, and the card keeps the keys.
  await card(0).focus()
  await h.keyboard.press('Alt+ArrowRight')
  await card(1).waitFor()
  check('⌥→ moves the card a day, and the keys stay on it', await card(1).evaluate((one) => one === document.activeElement))
  await undo()
  await card(0).waitFor()

  // The month: one press on a line is that goal's work of that day, ticked there; the whole day is a second press.
  await view('Month')
  const strip = h.locator(`[data-goal-strip="${made.goal}"]`)
  await strip.scrollIntoViewIfNeeded()
  const stroke = await strip.locator('i').nth(today.getDate() - 1).boundingBox()
  await h.mouse.click(stroke.x + stroke.width / 2, stroke.y + stroke.height - 6)
  const pop = h.locator(`[data-goal-day-pop="${on(0)}"]`)
  await pop.getByRole('checkbox', { name: 'Easy run' }).click()
  await h.waitForFunction((id) => document.querySelector(`[data-goal-strip="${id}"] i[data-now]`)?.dataset.is === 'did', made.goal)
  check('a line in the month opens that day’s work, and ticking it there fills the line', true)
  await pop.getByText('Open the whole day').click()
  check('“Open the whole day” is the day itself', await h.locator('[data-goal-span=day]').getAttribute('data-goal-day') === on(0))

  // The year: a checkpoint pulled past the one after it stops the day before it, by hand and by keys; Esc puts it back.
  await view('Year')
  // Someone who came by a click: ← and → are the page's, never the row of views'.
  await h.keyboard.press('ArrowRight')
  check('→ after a click on “Year” goes to the next one', await h.locator('[data-goal-span-title]', { hasText: String(today.getFullYear() + 1) }).waitFor({ timeout: 4000 }).then(() => true, () => false))
  await h.keyboard.press('t')
  await h.locator('[data-goal-span-title]', { hasText: String(today.getFullYear()) }).waitFor()
  check('a goal crossed off says the day it was reached', await h.locator('[data-goal-span=year]').innerText().then((text) => /Reached \d/.test(text) && !/Invalid/.test(text)))
  const mark = (id) => h.locator(`[data-goal-mark="${id}"]`)
  const dayOf = async (id) => (await plan()).checkpoints.find((one) => one.id === id).day
  if (nextYear <= 45) await h.keyboard.press('ArrowRight')
  await mark(made.first).waitFor()
  await mark(made.first).scrollIntoViewIfNeeded()
  const at = await mark(made.first).boundingBox()
  const pull = async (x) => { await h.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await h.mouse.down(); await h.mouse.move(at.x + x, at.y + at.height / 2, { steps: 10 }) }
  // With a celebration up in the corner (the book's own “Book Two finished!”): Esc is the carried mark's, and the card stays.
  const cheer = h.locator('[data-celebration-headline]')
  const cheered = await cheer.waitFor({ timeout: 8000 }).then(() => true, () => false)
  await pull(400)
  await h.keyboard.press('Escape')
  await h.mouse.up()
  check('Esc puts a held checkpoint back', await dayOf(made.first) === on(five), `${await dayOf(made.first)}, a celebration up: ${cheered}`)
  await mark(made.first).focus()
  await h.keyboard.press('ArrowRight')
  await said('is on')
  check('→ on a checkpoint is a week later', await dayOf(made.first) === on(five + 7))
  await undo()
  check('⌘Z puts the week later back', await until(async () => (await dayOf(made.first)) === on(five)), `${await dayOf(made.first)}; on screen: ${await h.evaluate(() => [...document.querySelectorAll('[data-sonner-toast], [data-toast], [role=status]')].map((one) => one.innerText).join(' / '))}; the keys on ${await h.evaluate(() => document.activeElement?.outerHTML.slice(0, 120))}`)
  await until(async () => (await dayOf(made.first)) === on(five) && Math.abs((await mark(made.first).boundingBox()).x - at.x) < 1)
  // A slip, taken back in the same breath: the mark goes back too. It stayed a week later on the line for good, over a book that said otherwise (25 Dec).
  await h.keyboard.press('ArrowRight')
  await h.keyboard.press('Meta+z')
  await until(async () => (await dayOf(made.first)) === on(five))
  check('moved and taken back at once, the mark is back where it was', await until(async () => Math.abs((await mark(made.first).boundingBox()).x - at.x) < 1), JSON.stringify([await mark(made.first).boundingBox(), at]))
  const stood = await mark(made.first).boundingBox()
  await pull(600)
  await h.mouse.up()
  // Asked of the plan itself: the notice of the week later may still be fading, with the same words.
  const stopped = await until(async () => (await dayOf(made.first)) === on(ten - 1), 4000)
  check('dragged past the next checkpoint, it stops the day before it', stopped, `${await dayOf(made.first)}, not ${on(ten - 1)}; the other ${await dayOf(made.last)}; the mark stood at ${JSON.stringify(stood)}, pulled from ${JSON.stringify(at)}`)
  await undo()
  // The hours you have: never filled in by the app; typed, the weeks that ask too much are said.
  const had = await h.evaluate(async () => (await window.api.haligtree('settings')).goalHours)
  await h.locator('[data-goal-have]').fill('1')
  await h.keyboard.press('Enter')
  check('the hours you have are typed in place', await said('You have 1 hour a week now') && await h.evaluate(async () => (await window.api.haligtree('settings')).goalHours) === 1)
  await undo()
  await until(async () => (await h.evaluate(async () => (await window.api.haligtree('settings')).goalHours)) === had)

  // The goal's own page, opened from the List: its icon and name on one line at the page's edge, the name small and whole
  // however long, and how far along it is beside its day (the owner, 25 Dec: the icon stood over a name three times as large).
  const long = 'Run a half marathon by the sea with everyone from the Tuesday club, the slow ones and the fast ones, before the summer is over'
  await h.evaluate(([id, title]) => window.api.haligtree('item:save', id, { title }), [made.goal, long])
  await h.getByRole('tab', { name: 'List', exact: true }).click()
  await h.locator(`[data-goals-table] [data-goal-row="${made.goal}"] [data-goal-name]`).click()
  const top = h.locator(`[data-open="${made.goal}"] [data-collection-header]`)
  await top.locator('[data-goal-name]', { hasText: 'Tuesday club' }).waitFor()
  await h.waitForTimeout(600)
  const head = await top.evaluate((at) => {
    const of = (one) => one.getBoundingClientRect(), icon = of(at.querySelector('[data-goal-icon]')), name = at.querySelector('[data-goal-name]'), box = of(name), words = getComputedStyle(name)
    return { beside: icon.right < box.left && Math.abs(icon.top - box.top) < 3, edge: Math.abs(icon.left - of(at.firstElementChild).left), size: parseFloat(words.fontSize), whole: name.scrollHeight <= name.clientHeight + 2 && of(at).bottom > box.bottom, meta: at.innerText }
  })
  check('a goal’s page: its icon beside its name on the page’s edge, the name small and never cut, its checkpoints counted', head.beside && head.edge < 1 && head.size < 24 && head.whole && /0 of 2 checkpoints/.test(head.meta), JSON.stringify(head))
  // Pressed, its icon opens the one icon menu: an icon and a colour, and nothing about the screen (the owner, 25 Dec: "why
  // is this showing on an icon menu?"). Whether it is kept on screen is in the goal's own menu.
  await top.locator('[data-goal-icon]').click()
  await until(async () => !!(await iconMenu(h)))
  await h.locator('[data-icon-menu] [data-icon-choice="rocket"]').click()
  await h.locator('[data-icon-menu] [data-color-dot="green"]').click()
  const worn = await until(async () => { const one = await h.evaluate((id) => window.api.haligtree('item', id), made.goal); return one.goalIcon === 'rocket' && one.goalColor === 'green' })
  // Its chosen icon is lit once the window has read the goal again, a moment after the book has it.
  await until(async () => (await iconMenu(h))?.on === 'rocket')
  const menu = await iconMenu(h)
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/icon-goal.png` })
  check('a goal’s icon opens the icon menu: its icon and its colour, both landing as they are pressed', worn && menu?.said === 'Its icon | Icons | Emoji | Your own | Its colour' && menu.on === 'rocket', JSON.stringify(menu))
  await h.keyboard.press('Escape')
  await h.locator(`[data-open="${made.goal}"] [data-note-head] [aria-label$=" menu"]`).last().click()
  await h.getByRole('menuitem', { name: 'Keep on screen' }).hover()
  await h.getByRole('menuitem', { name: /^Always/ }).click()
  check('“Keep on screen” is in the goal’s menu, and keeps it there', await until(async () => (await h.evaluate((id) => window.api.haligtree('item', id), made.goal)).beacon === 'always'))
  return made
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { check, done } = checks()
  const s = await sandbox({ width: 1190, height: 800, at: '10:00', weekday: 3 })
  s.h.setDefaultTimeout(8000)
  try {
    await goalsYear({ h: s.h, check, s })
  } finally {
    await s.close()
  }
  done()
}
