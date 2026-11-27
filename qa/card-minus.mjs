// An everyday person and a goal's card on the desktop (25 Nov, asked again and again: "what do you think a person
// expects if they click this button? yet it just glitches, turns into pill then expands on its own again but then loses
// focus and becomes transparent"). The card is out (its pill clicked, if the sandbox laid it down as a pill): it stays
// open two seconds on with the pointer gone. They click away to another window: the card keeps its full strength. They
// press its “−”: the card leaves the desktop, nothing comes back on its own two seconds on, and the main window says so
// with “Put it back”. They press that: the card is back, whole and opaque.
//
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/card-minus.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.HALIGTREE_QA_VIRTUAL ??= '1'

const { check, done } = checks()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (test, ms) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (await test()) return true
  return test()
}

const c = await sandbox()
/** The goal card's window, if one is on the desktop. */
const goalWin = () => c.electron.evaluate(({ BrowserWindow }) => {
  const w = BrowserWindow.getAllWindows().find((one) => !one.isDestroyed() && one.isVisible() && /view=sticky/.test(one.webContents.getURL()) && one.webContents.getURL().includes('type=goal&'))
  return w ? { id: w.id, url: w.webContents.getURL() } : null
})
/** What the card's page shows: a pill or the card, and how strongly the page is drawn (its body's opacity). */
const seen = (page) => page.evaluate(() => {
  const pill = document.querySelector('[data-desk-pill]')
  const card = document.querySelector('[data-goal-card]')
  const root = document.getElementById('root')
  return {
    pill: pill ? pill.getAttribute('data-desk-pill') : null,
    card: !!card && getComputedStyle(root).visibility !== 'hidden',
    opacity: Number(getComputedStyle(document.body).opacity),
    blurred: document.documentElement.dataset.blurred ?? null
  }
})

try {
  await c.v('settings:set', { sounds: false, stickiesFrosted: false, stickiesGlass: false })
  check('a goal card is on the desktop', await until(async () => !!(await goalWin()), 15_000))
  await wait(1500)
  const goal = await goalWin()
  const pageOf = () => c.electron.windows().find((p) => p.url() === goal.url)
  let page = pageOf()
  // Laid down as a tab at the screen's edge: the pointer near the stack brings it out of its strip (stood in: the
  // windows are parked off screen), they click it, and it opens.
  await c.electron.evaluate(() => globalThis.haligtreeStackNear(true))
  await wait(600)
  const pill = await page.evaluate(() => { const p = document.querySelector('[data-desk-pill]'); if (!p || getComputedStyle(p).visibility === 'hidden') return null; const r = p.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
  if (pill) {
    await page.mouse.click(pill[0], pill[1])
    check('its pill clicked, the card opens', await until(async () => { const s = await seen(page); return s.card && s.pill === null }, 5000), JSON.stringify(await seen(page)))
  }
  // The pointer leaves; two seconds on it is still the card, nothing folded or reopened.
  await page.mouse.move(-40, -40)
  await wait(2000)
  const open = await seen(page)
  check('two seconds on, with the pointer gone, it is still the open card', open.card && open.pill === null, JSON.stringify(open))

  // They had clicked the card, then go to another window: the card keeps its full strength.
  await c.electron.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.focus(), goal.id)
  await wait(300)
  await c.electron.evaluate(({ BrowserWindow }, id) => BrowserWindow.getAllWindows().find((one) => one.id !== id && one.isVisible() && /view=home/.test(one.webContents.getURL()))?.focus(), goal.id)
  await wait(500)
  const left = await seen(page)
  check('left for another window, the card is as solid as before (body opacity 1)', left.opacity === 1, JSON.stringify(left))

  // Its “−”: off the desktop at once.
  await page.evaluate(() => document.querySelector('[data-goal-card]')?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })))
  await page.locator('[data-sticky-close]').first().click({ force: true, timeout: 5000 })
  check('its “−” takes the card off the desktop', await until(async () => !(await goalWin()), 4000))
  await wait(2000)
  check('two seconds on, nothing has come back on its own (no card, no pill)', !(await goalWin()))
  const said = c.h.locator('button', { hasText: 'Put it back' }).first()
  check('the main window says so, with “Put it back”', await said.isVisible({ timeout: 4000 }).catch(() => false))

  // Put back: the card is out again, whole and opaque.
  await said.click({ timeout: 4000 })
  check('“Put it back” brings the card back', await until(async () => !!(await goalWin()), 6000))
  const back = await goalWin()
  page = c.electron.windows().find((p) => p.url() === back.url)
  await wait(1500)
  const again = page ? await seen(page) : null
  check('back, it is whole and opaque', !!again && (again.card || again.pill !== null) && again.opacity === 1, JSON.stringify(again))
} catch (error) {
  check('ran to the end', false, String(error?.message ?? error).split('\n')[0])
} finally {
  console.log(c.errors.length ? 'errors: ' + c.errors.slice(0, 3).join(' | ') : 'no page errors')
  await c.close()
  done()
}
