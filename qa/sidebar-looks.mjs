// The sidebar's looks (place-homes.tsx), walked as an everyday person who has heard of the "notes first" way of
// working: in Settings they pick “Notes first”, find their daily places in the ribbon and Notes, Library, Files,
// Recent and Tags as tabs at the top, Writing's folders straight under the lit tab with no Writing row over them, and
// right-click the empty space under them for “New folder”; they open the Library tab, then right-click Calendar in the ribbon and choose “Move to
// sidebar”, and Files at the top “Move to ribbon”. A first-timer's wrong turn: with the top full, “Move to top” is
// there but greyed. Then the everyday way, by dragging: Review from the ribbon onto the full top is refused and stays
// put; Home dragged from the top into the sidebar becomes a row there, gone from the top in the very frame it is let
// go; Review then fits at the top's end; Calendar dragged from the sidebar goes back to the ribbon. They quit and open
// the app again, and find it all where they left it; then they pick “Haligtree” again and every place is a row in the
// sidebar once more.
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
const toastSays = (h) => h.locator('[data-toast]').last().innerText().catch(() => '')
// A place carried by the pointer from one home onto another, in small steps as a hand moves; what the card said just
// before letting go is handed back.
const carry = async (h, from, to) => {
  const a = await h.locator(from).first().boundingBox()
  const b = await h.locator(to).first().boundingBox()
  const [x0, y0, x1, y1] = [a.x + a.width / 2, a.y + a.height / 2, b.x + b.width / 2, b.y + Math.min(b.height / 2, 160)]
  await h.mouse.move(x0, y0)
  await h.mouse.down()
  for (let i = 1; i <= 14; i++) (await h.mouse.move(x0 + ((x1 - x0) * i) / 14, y0 + ((y1 - y0) * i) / 14), await h.waitForTimeout(16))
  await h.waitForTimeout(300)
  const said = await h.locator('[data-lifted]').first().innerText().catch(() => '')
  await h.mouse.up()
  return said
}

try {
  let { h, v } = c
  await v('settings:set', { hintRate: 0, sounds: false })
  await h.waitForTimeout(600)
  check('to start, the Haligtree look: no ribbon, no tabs at the top', (await h.$$(RIBBON)).length === 0 && (await h.$$(TABS)).length === 0)

  // Settings › Sidebar look › “Notes first”, by its drawn tile.
  await c.go('settings')
  // Settings opens on one section: “Sidebar look” is under Appearance.
  await h.getByRole('button', { name: 'Appearance' }).first().click()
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
  // The lit tab says it is Writing: no Writing row over the tree, its folders are the panel's top level, on the
  // sidebar's own edge where Favorites' heading starts, never one step in under nothing (the owner, 5 Dec: "go on the
  // writing header", then "now it looks indented under nothing").
  check('Notes first: no Writing row over the tree, its folders at the top', (await h.$$(SIDE_ROW('Writing'))).length === 0 && (await h.$$('[data-side-tab-panel="articles"] [data-side-folder]')).length > 0)
  const edges = await h.evaluate(() => {
    const left = (sel) => document.querySelector(sel)?.getBoundingClientRect().left
    return { fav: left('[data-side-heading="pinned"]'), folder: left('[data-side-tab-panel="articles"] [data-side-folder]') }
  })
  check('Writing\'s folders start on the edge Favorites\' heading keeps, not indented under nothing', edges.fav != null && edges.folder != null && Math.abs(edges.fav - edges.folder) <= 2, JSON.stringify(edges))
  // A first-timer looking for "New folder" right-clicks the empty space under the tree: what can be made there, and
  // nothing about a Writing row that is not there (the owner, 5 Dec, of "Open" and "Move to ribbon" there: "does this
  // make sense"). A line's name runs on into its keycap ("New folder⌃⌘N"), so lines are found by how they start.
  const panel = await h.locator('[data-side-tab-panel="articles"]').boundingBox()
  await h.mouse.click(panel.x + panel.width / 2, panel.y + panel.height - 8, { button: 'right' })
  const line = (start) => h.getByRole('menuitem', { name: new RegExp(`^${start}`) })
  await line('New folder').waitFor({ timeout: 3000 }).catch(() => undefined)
  check('a right click under Writing\'s tree offers “New page” and “New folder”', await line('New folder').isVisible() && await line('New page').isVisible())
  const rowLines = await h.$$eval('[role="menuitem"]', (all) => all.map((one) => one.textContent.trim()).filter((name) => /^(Open|Move to|Hide from)/.test(name)))
  check('and none of a row\'s lines: no “Open”, “Open in…”, “Move to ribbon” or “Move to sidebar”', rowLines.length === 0, rowLines.join(' | '))
  await h.keyboard.press('Escape')
  await h.waitForTimeout(300)

  // A tab switches the panel; the picked one stands on its raised tile.
  await h.click('[data-top-tab="library"]')
  await h.waitForTimeout(500)
  check('the Library tab shows Library\'s pages as rows', (await h.$$('[data-side-tab-panel="library"] [data-side-row]')).length > 0)
  check('the Library tab is the one picked', (await h.getAttribute('[data-top-tab="library"]', 'aria-selected')) === 'true')
  // Tags has a page of its own: its tab opens that page and leaves the sidebar as it was, never a few tags in the
  // sidebar (the owner, 5 Dec: "files, recent and tags should just take me to the page").
  await h.click('[data-top-tab="tags"]')
  await h.waitForTimeout(600)
  check('the Tags tab opens the Tags page, the sidebar still on Library', (await h.getAttribute('[data-top-tab="tags"]', 'aria-selected')) === 'true' && (await h.$$('[data-side-tab-panel="tags"]')).length === 0 && (await h.$$('[data-side-tab-panel="library"]')).length === 1)
  // Recent too: its own page, everything opened, newest first under its day, never the last few as sidebar rows. A gem
  // opened just now leads it, under "Today".
  const gem = (await v('items', 'nugget')).find((one) => !one.private && !one.archivedAt)
  await c.send('nugget', gem.id)
  await h.waitForTimeout(1200)
  await h.click('[data-top-tab="recent"]')
  await h.waitForTimeout(1200)
  const recentPage = await h.evaluate(() => {
    const page = document.querySelector('[data-page="recent"] [data-recent-page]')
    return { head: page?.querySelector('[data-group-head]')?.getAttribute('data-group-head'), first: page?.querySelector('[data-id]')?.getAttribute('data-id') }
  })
  check('the Recent tab opens the Recent page, the sidebar still on Library', (await h.getAttribute('[data-top-tab="recent"]', 'aria-selected')) === 'true' && (await h.$$('[data-side-tab-panel="recent"]')).length === 0 && (await h.$$('[data-side-tab-panel="library"]')).length === 1)
  check('the Recent page leads with the gem just opened, under "Today"', recentPage.first === gem.id && /^Today/.test(recentPage.head ?? ''), JSON.stringify(recentPage))
  // One home each: a page under the Library tab is no icon in the ribbon as well.
  const underLibrary = await h.$$eval('[data-side-tab-panel="library"] [data-side-row]', (all) => all.map((one) => one.getAttribute('aria-label')))
  const inRibbon = await h.$$eval(RIBBON, (all) => all.map((one) => one.getAttribute('aria-label')))
  check('Library\'s pages show once: none of them is in the ribbon too', underLibrary.length > 0 && !underLibrary.some((name) => inRibbon.includes(name)), `${underLibrary} | ${inRibbon}`)
  // The ribbon's places are named on pointing.
  await h.hover('[data-ribbon-place="calendar"]')
  await h.waitForTimeout(900)
  check('pointing at a ribbon icon names it', /Calendar/.test(await h.locator('[role="tooltip"]').first().innerText().catch(() => '')))
  check('every ribbon icon and top tab shows the hand', (await h.$$eval(`${RIBBON}, ${TABS}`, (all) => all.filter((one) => getComputedStyle(one).cursor !== 'pointer').length)) === 0)

  // Calendar to the sidebar, from its right-click menu in the ribbon.
  await h.click('[data-ribbon-place="calendar"]', { button: 'right' })
  await menuLine(h, 'Move to sidebar').waitFor({ timeout: 3000 }).catch(() => undefined)
  check('Calendar\'s menu offers the sidebar and the top (greyed while the top is full), not the ribbon it is in', await menuLine(h, 'Move to sidebar').isVisible() && await h.getByRole('menuitem', { name: /^Move to top/ }).isVisible() && !(await h.getByRole('menuitem', { name: /^Move to ribbon/ }).count()))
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

  // The everyday way: dragging. Onto the full top, Review is refused, and stays in the ribbon.
  const refused = await carry(h, '[data-ribbon-place="review"]', '[data-top-tabs]')
  check('carried over the full top, the card says the top holds five', /holds five/.test(refused), refused)
  await h.waitForTimeout(500)
  check('let go there, it is refused and said, and Review stays in the ribbon', /holds five/.test(await toastSays(h)) && (await ids(h, RIBBON)).includes('review') && (await ids(h, TABS)).length === 5)
  // Home from the top down into the sidebar: a row there, out of the top in the frame it is let go (no flash back).
  const toSide = await carry(h, '[data-top-tab="home"]', '[data-row-drop="sidebar"]')
  check('carried over the sidebar, the card says “Move to sidebar”', /Move to sidebar/.test(toSide), toSide)
  check('let go, Home is gone from the top at once', !(await ids(h, TABS)).includes('home'))
  await h.waitForTimeout(900)
  check('Home is a row in the sidebar, and the top holds four', (await h.$$(SIDE_ROW('Home'))).length === 1 && (await ids(h, TABS)).length === 4)
  // Review from the ribbon up to the top: it fits now, at the top's end.
  await carry(h, '[data-ribbon-place="review"]', '[data-top-tabs]')
  check('let go on the top, Review is gone from the ribbon at once', !(await ids(h, RIBBON)).includes('review'))
  await h.waitForTimeout(900)
  check('Review is the top\'s last tab', (await ids(h, TABS)).join() === 'articles,library,recent,tags,review', (await ids(h, TABS)).join())
  // Calendar, a row in the sidebar since its menu sent it there, dragged back to the ribbon.
  const toRibbon = await carry(h, SIDE_ROW('Calendar'), '[data-ribbon]')
  check('carried over the ribbon, the card says “Move to ribbon”', /Move to ribbon/.test(toRibbon), toRibbon)
  await h.waitForTimeout(900)
  check('Calendar is in the ribbon again, and no row in the sidebar', (await ids(h, RIBBON)).includes('calendar') && (await h.$$(SIDE_ROW('Calendar'))).length === 0)

  // Quit and open again: everything where it was left.
  await c.close()
  c = await sandbox({ width: 1200, height: 800, at: CALM_HOUR })
  ;({ h, v } = c)
  await h.waitForTimeout(1200)
  check('reopened: Home is still a row in the sidebar, Calendar and Files in the ribbon', (await h.$$(SIDE_ROW('Home'))).length === 1 && (await ids(h, RIBBON)).includes('calendar') && (await ids(h, RIBBON)).includes('media'))
  check('reopened: the top in the order it was left, Review last', (await ids(h, TABS)).join() === 'articles,library,recent,tags,review', (await ids(h, TABS)).join())
  check('reopened: the Library tab is still the one picked', (await h.getAttribute('[data-top-tab="library"]', 'aria-selected').catch(() => null)) === 'true')

  // Back to the Haligtree look: every place a row in the sidebar again, the hand-made moves let go of.
  await c.go('settings')
  // Settings opens on one section: “Sidebar look” is under Appearance.
  await h.getByRole('button', { name: 'Appearance' }).first().click()
  await h.waitForTimeout(600)
  const back = h.locator('[data-choices="Sidebar look"] [data-choice="haligtree"]')
  await back.scrollIntoViewIfNeeded()
  await back.click()
  await h.waitForTimeout(900)
  check('Haligtree again: no ribbon and no top tabs', (await h.$$(RIBBON)).length === 0 && (await h.$$(TABS)).length === 0)
  check('Haligtree again: Home and Calendar are rows in the sidebar', (await h.$$(SIDE_ROW('Home'))).length === 1 && (await h.$$(SIDE_ROW('Calendar'))).length === 1)
  check('Haligtree again: the look is picked in Settings', (await back.getAttribute('aria-checked')) === 'true')
  check('Haligtree again: Writing is a row in the sidebar, its tree under it', (await h.$$(SIDE_ROW('Writing'))).length === 1)
  check('no page errors', c.errors.length === 0, c.errors.join(' | '))
} finally {
  await c.close()
}
done()
