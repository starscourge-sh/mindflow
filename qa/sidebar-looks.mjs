// The sidebar's looks (place-homes.tsx), walked as an everyday person who has heard of the "notes first" way of
// working: in Settings they pick “Notes first”, find their daily places in the ribbon and Notes, Library, Files,
// Recent and Tags as tabs at the top, open the Library tab, then right-click Calendar in the ribbon and choose “Move to
// sidebar”, and Files at the top “Move to ribbon”. A first-timer's wrong turn: with the top full, “Move to top” is
// there but greyed. They quit and open the app again, and find it all where they left it; then they pick “Haligtree”
// again and every place is a row in the sidebar once more.
//   qa/run-one.sh out-x sidebar-looks
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { CALM_HOUR, sandbox } = await import('./sandbox-lib.mjs')
const { check, done } = checks()

const RIBBON = '[data-ribbon] [data-ribbon-place]'
const TABS = '[data-top-tabs] [data-top-tab]'
const SIDE_ROW = (label) => `aside nav [data-side-row][aria-label="${label}"]`
let c = await sandbox({ width: 1200, height: 800, at: CALM_HOUR })
const ids = (h, sel) => h.$$eval(sel, (all) => all.map((one) => one.getAttribute('data-ribbon-place') ?? one.getAttribute('data-top-tab')))
const menuLine = (h, name) => h.getByRole('menuitem', { name, exact: true })
const toastSays = (h) => h.locator('[data-sonner-toast]').last().innerText().catch(() => '')

try {
  let { h, v } = c
  await v('settings:set', { hintRate: 0, sounds: false })
  await h.waitForTimeout(600)
  check('to start, the Haligtree look: no ribbon, no tabs at the top', (await h.$$(RIBBON)).length === 0 && (await h.$$(TABS)).length === 0)

  // Settings › Sidebar look › “Notes first”, by its drawn tile.
  await c.go('settings')
  // Settings opens on one section: “Sidebar look” is under Appearance.
  await h.getByText('Appearance', { exact: true }).first().click()
  await h.waitForTimeout(600)
  const tile = h.locator('[data-choices="Sidebar look"] [data-choice="notes"]')
  await tile.scrollIntoViewIfNeeded()
  check('“Sidebar look” shows two drawn looks to pick from', (await h.$$('[data-choices="Sidebar look"] [data-choice] [data-win-side]')).length === 2)
  check('the “Notes first” tile draws its ribbon and top tabs', (await h.$$('[data-choices="Sidebar look"] [data-choice="notes"] [data-win-ribbon]')).length === 1 && (await h.$$('[data-choices="Sidebar look"] [data-choice="notes"] [data-win-top]')).length === 1)
  await tile.click()
  await h.waitForTimeout(900)
  const ribbon = await ids(h, RIBBON)
  const tabs = await ids(h, TABS)
  check('Notes first: the top holds Writing, Library, Files, Recent and Tags', tabs.join() === 'articles,library,media,recent,tags', tabs.join())
  check('Notes first: the daily places are in the ribbon', ['home', 'inbox', 'day', 'today', 'calendar', 'review'].every((id) => ribbon.includes(id)), ribbon.join())
  check('Notes first: Calendar is no row in the sidebar', (await h.$$(SIDE_ROW('Calendar'))).length === 0)
  check('Notes first: Writing\'s tree is the first tab\'s panel', (await h.$$('[data-side-tab-panel="articles"]')).length === 1)

  // A tab switches the panel; the picked one stands on its raised tile.
  await h.click('[data-top-tab="library"]')
  await h.waitForTimeout(500)
  check('the Library tab shows Library\'s pages as rows', (await h.$$('[data-side-tab-panel="library"] [data-side-row]')).length > 0)
  check('the Library tab is the one picked', (await h.getAttribute('[data-top-tab="library"]', 'aria-selected')) === 'true')
  // The ribbon's places are named on pointing.
  await h.hover('[data-ribbon-place="calendar"]')
  await h.waitForTimeout(900)
  check('pointing at a ribbon icon names it', /Calendar/.test(await h.locator('[role="tooltip"]').first().innerText().catch(() => '')))
  check('every ribbon icon and top tab shows the hand', (await h.$$eval(`${RIBBON}, ${TABS}`, (all) => all.filter((one) => getComputedStyle(one).cursor !== 'pointer').length)) === 0)

  // Calendar to the sidebar, from its right-click menu in the ribbon.
  await h.click('[data-ribbon-place="calendar"]', { button: 'right' })
  check('Calendar\'s menu offers the sidebar and the top, not the ribbon it is in', await menuLine(h, 'Move to sidebar').isVisible() && await menuLine(h, 'Move to top').isVisible() && !(await menuLine(h, 'Move to ribbon').count()))
  await menuLine(h, 'Move to sidebar').click()
  await h.waitForTimeout(900)
  check('Calendar is a row in the sidebar now', (await h.$$(SIDE_ROW('Calendar'))).length === 1)
  check('and gone from the ribbon', !(await ids(h, RIBBON)).includes('calendar'))
  check('the move is said, with Undo', /Calendar.*sidebar/.test(await toastSays(h)))

  // Files to the ribbon, from its tab at the top.
  await h.click('[data-top-tab="media"]', { button: 'right' })
  await menuLine(h, 'Move to ribbon').click()
  await h.waitForTimeout(900)
  check('Files is in the ribbon now', (await ids(h, RIBBON)).includes('media'))
  check('and the top holds four', (await ids(h, TABS)).length === 4)

  // A first-timer fills the top, then tries for a sixth: offered, greyed, and said why.
  await h.click('[data-ribbon-place="home"]', { button: 'right' })
  await menuLine(h, 'Move to top').click()
  await h.waitForTimeout(900)
  check('Home went to the top: it holds five', (await ids(h, TABS)).length === 5)
  await h.click('[data-ribbon-place="inbox"]', { button: 'right' })
  const full = h.getByRole('menuitem').filter({ hasText: 'Move to top' })
  check('with the top full, “Move to top” is greyed and says the top holds five', (await full.getAttribute('data-disabled')) !== null && /holds five/.test(await full.innerText()))
  await h.keyboard.press('Escape')
  await h.waitForTimeout(300)

  // Quit and open again: everything where it was left.
  await c.close()
  c = await sandbox({ width: 1200, height: 800, at: CALM_HOUR })
  ;({ h, v } = c)
  await h.waitForTimeout(1200)
  check('reopened: Calendar is still a row in the sidebar', (await h.$$(SIDE_ROW('Calendar'))).length === 1)
  check('reopened: Files is still in the ribbon', (await ids(h, RIBBON)).includes('media'))
  check('reopened: the top still holds Home and four more', (await ids(h, TABS)).join() === 'articles,library,recent,tags,home', (await ids(h, TABS)).join())
  check('reopened: the Library tab is still the one picked', (await h.getAttribute('[data-top-tab="library"]', 'aria-selected').catch(() => null)) === 'true')

  // Back to the Haligtree look: every place a row in the sidebar again, the hand-made moves let go of.
  await c.go('settings')
  // Settings opens on one section: “Sidebar look” is under Appearance.
  await h.getByText('Appearance', { exact: true }).first().click()
  await h.waitForTimeout(600)
  const back = h.locator('[data-choices="Sidebar look"] [data-choice="haligtree"]')
  await back.scrollIntoViewIfNeeded()
  await back.click()
  await h.waitForTimeout(900)
  check('Haligtree again: no ribbon and no top tabs', (await h.$$(RIBBON)).length === 0 && (await h.$$(TABS)).length === 0)
  check('Haligtree again: Home and Calendar are rows in the sidebar', (await h.$$(SIDE_ROW('Home'))).length === 1 && (await h.$$(SIDE_ROW('Calendar'))).length === 1)
  check('Haligtree again: the look is picked in Settings', (await back.getAttribute('aria-checked')) === 'true')
  check('no page errors', c.errors.length === 0, c.errors.join(' | '))
} finally {
  await c.close()
}
done()
