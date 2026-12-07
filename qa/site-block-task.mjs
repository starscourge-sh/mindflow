// A task that needs a blocked site (the owner, 7 Dec: "im doing a task that literally requires me to study my twitter
// bookmarks ... so i think that site blocker needs to be on the task as well"). An everyday user, Twitter and YouTube
// blocked: the task links to an X page, so its details offer "Let Twitter through"; one click keeps it on the task.
// In a session on that task Twitter opens and YouTube is still sent away; YouTube's block page offers "Let it through
// for this task" after a short wait, and pressing it lets YouTube through too. The browser is stubbed, as in
// site-block.mjs. QA_SHOTS keeps the task's island and the block page.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860 })
const { electron, h, v, send } = c
const shots = process.env.QA_SHOTS
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const fake = (one) => electron.evaluate((_, f) => void (globalThis.siteBlockFake = f), one)
const sentAway = () => electron.evaluate(() => (globalThis.siteBlockAway ?? []).map((one) => one.url))
const through = async (id) => ((await v('tasks')) ?? []).find((one) => one.id === id)?.sitesThrough ?? null
try {
  await v('settings:set', { focusTools: true, siteBlock: true, alwaysBlock: false, blockSites: ['@social', 'youtube.com'], countIn: false, quietStart: '03:00', quietEnd: '03:01' })
  const made = await v('task:add', 'Study my Twitter bookmarks today https://x.com/i/bookmarks')
  const id = made?.id ?? made
  await send('task', id); await h.waitForTimeout(1500)
  const offer = h.locator('[data-task-site-offer="x.com"]')
  check('the task, linking to X, offers to let Twitter through', await offer.isVisible().catch(() => false))
  if (shots) await h.locator('label:has([aria-label="A site to let through"])').locator('xpath=..').screenshot({ path: `${shots}/field.png` }).catch(() => {})
  await offer.click().catch(() => {}); await h.waitForTimeout(900)
  check('one click keeps Twitter on the task', (await through(id)) === 'x.com', String(await through(id)))
  check('and shows it as a chip with its ×', await h.locator('[data-task-site="x.com"] button').isVisible().catch(() => false))
  // A power user on keys: the blocked sites are offered, typing narrows them, ↵ takes the first.
  check('nothing more is listed until you type', (await h.locator('[data-task-site-pick]').count()) === 0)
  await h.getByLabel('A site to let through').fill('you'); await h.waitForTimeout(300)
  check('typing offers the blocked sites that match', (await h.locator('[data-task-site-pick]').count()) === 1 && await h.locator('[data-task-site-pick="youtube.com"]').isVisible())
  if (shots) await h.locator('[data-task-site-offers]').screenshot({ path: `${shots}/offers.png` }).catch(() => {})
  await h.getByLabel('A site to let through').fill(''); await h.waitForTimeout(200)
  if (shots) await h.locator('[data-task-sites]').locator('xpath=ancestor::*[contains(@class,"rounded")][1]').screenshot({ path: `${shots}/task-island.png` }).catch(() => {})

  await h.mouse.click(600, 400); await h.keyboard.press('Escape'); await h.waitForTimeout(400); await h.keyboard.press('Escape')
  await c.go('today'); await h.waitForTimeout(1200)
  const row = h.locator('[data-task-through]').first()
  check('and its row in the list says it, with a globe', (await row.textContent().catch(() => '')) === 'Twitter let through', await row.textContent().catch(() => 'none'))
  if (shots) await row.locator('xpath=ancestor::*[@data-task-meta][1]/..').screenshot({ path: `${shots}/row.png` }).catch(() => {})
  await v('session:start', id, 'Study my Twitter bookmarks', 25 * 60_000)
  await fake({ app: 'com.google.Chrome', url: 'https://x.com/i/bookmarks' })
  await wait(2600)
  check('in its session, Twitter is not sent away', !(await sentAway()).includes('https://x.com/i/bookmarks'), JSON.stringify(await sentAway()))
  await fake({ app: 'com.google.Chrome', url: 'https://www.youtube.com/watch?v=1' })
  await wait(2600)
  check('YouTube still is', (await sentAway()).includes('https://www.youtube.com/watch?v=1'), JSON.stringify(await sentAway()))

  const page = await electron.evaluate(() => globalThis.siteBlockPage('youtube.com', 'https://www.youtube.com/watch?v=1'))
  const win = await electron.evaluate(({ BrowserWindow }, url) => { const w = new BrowserWindow({ show: false, width: 900, height: 700 }); void w.loadURL(url); return w.id }, page)
  let pageWin = null
  for (let i = 0; i < 30 && !pageWin; i++) { pageWin = electron.windows().find((one) => one.url().startsWith(page.split('?')[0])); if (!pageWin) await wait(200) }
  await pageWin.waitForLoadState()
  check('YouTube’s block page offers “Let it through for this task”, waiting first', await pageWin.locator('#through').isDisabled() && /Let it through for this task/.test(await pageWin.locator('#through').textContent()))
  if (shots) await pageWin.screenshot({ path: `${shots}/block-page.png` })
  await pageWin.waitForTimeout(5400)
  check('after the wait it can be pressed', await pageWin.locator('#through').isEnabled())
  await pageWin.locator('#through').click(); await wait(1500)
  check('pressed, YouTube joins the task’s sites', (await through(id)) === 'x.com youtube.com', String(await through(id)))
  void win
} catch (error) {
  check('ran to the end', false, String(error).slice(0, 400))
} finally { await c.close(); done() }
