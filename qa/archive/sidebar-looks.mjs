// The sidebar's looks (place-homes.tsx), walked as an everyday person who has heard of the "notes first" way of
// working: in Settings they pick “Notes first” by its drawn tile, and find every place an icon in the ribbon (the daily
// ones, Library's pages, Files, Recent and Tags) and the sidebar given to Favorites over Writing's tree, with no Writing row and
// no tabs over it. They right-click the empty space under the tree for “New folder”; Library's pages are icons of their
// own, and Sources', Tags', Files' and Recent's open their pages. They drag Day's icon down the ribbon past Goals, as on
// a Dock (the icon itself in the hand, the others gliding apart, nothing over the tree). They move Calendar to the top from its menu (the top is drawn
// as tabs only once it holds two), drag it back to the ribbon, and drag Review up to the top. They quit and open the
// app again and find it all where they left it; then they pick “Haligtree” again and every place is a row once more.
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
// before letting go is handed back. The place to let go on is found once the carry is under way: the top opens as
// somewhere to put a place only while one is carried.
const carry = async (h, from, to) => {
  const a = await h.locator(from).first().boundingBox()
  const [x0, y0] = [a.x + a.width / 2, a.y + a.height / 2]
  await h.mouse.move(x0, y0)
  await h.mouse.down()
  for (let i = 1; i <= 4; i++) (await h.mouse.move(x0 + i * 3, y0 + i * 3), await h.waitForTimeout(16))
  await h.waitForTimeout(300)
  const b = await h.locator(to).first().boundingBox()
  const [x1, y1] = [b.x + b.width / 2, b.y + Math.min(b.height / 2, 160)]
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


  // Settings › Sidebar look › “Notes first”, by its drawn tile: a ribbon of icons beside a sidebar of notes.
  await c.go('settings')
  // Settings opens on one section: “Sidebar look” is under Appearance.
  await h.getByRole('button', { name: 'Appearance' }).first().click()
  await h.waitForTimeout(600)
  const tile = h.locator('[data-choices="Sidebar look"] [data-choice="notes"]')
  await tile.scrollIntoViewIfNeeded()
  check('“Sidebar look” shows two drawn looks to pick from', (await h.$$('[data-choices="Sidebar look"] [data-choice] [data-win-side]')).length === 2)
  check('the “Notes first” tile draws its ribbon beside a tree of notes, no tabs over it', (await h.$$('[data-choices="Sidebar look"] [data-choice="notes"] [data-win-ribbon]')).length === 1 && (await h.$$('[data-choices="Sidebar look"] [data-choice="notes"] [data-win-tree]')).length === 1 && (await h.$$('[data-choices="Sidebar look"] [data-win-top]')).length === 0)
  await tile.click()
  await h.waitForTimeout(900)
  const ribbon = await ids(h, RIBBON)
  // Five tabs over the sidebar were tried and dropped (the owner, 5 Dec: "feels unnatural… lets try just having them on
  // the ribbon too"): every place is an icon in the ribbon, Library, Files, Recent and Tags too.
  check('Notes first: no tabs over the sidebar', (await h.$$('[data-top-tabs]')).length === 0)
  // Library's pages are icons of their own, Library's menu icon gone with nothing left in it (the owner, 6 Dec, of that
  // menu: "move to ribbon too").
  check('Notes first: the ribbon holds the daily places, Library\'s pages, Files, Recent and Tags, no Library menu', ['home', 'inbox', 'day', 'today', 'calendar', 'review', 'nuggets', 'sources', 'map', 'media', 'recent', 'tags'].every((id) => ribbon.includes(id)) && !ribbon.includes('library'), ribbon.join())
  check('Notes first: Calendar is no row in the sidebar', (await h.$$(SIDE_ROW('Calendar'))).length === 0)
  check('Notes first: the sidebar is Writing\'s tree', (await h.$$('[data-side-tab-panel="articles"]')).length === 1)
  // No Writing row over the tree, its folders the sidebar's top level, on the sidebar's own edge where Favorites'
  // heading starts, never one step in under nothing (the owner, 5 Dec: "go on the writing header", then "now it looks
  // indented under nothing").
  check('Notes first: no Writing row over the tree, its folders at the top', (await h.$$(SIDE_ROW('Writing'))).length === 0 && (await h.$$('[data-side-tab-panel="articles"] [data-side-folder]')).length > 0)
  const edges = await h.evaluate(() => {
    const left = (sel) => document.querySelector(sel)?.getBoundingClientRect().left
    return { fav: left('[data-side-heading="pinned"]'), folder: left('[data-side-tab-panel="articles"] [data-side-folder]') }
  })
  check('Writing\'s folders start on the edge Favorites\' heading keeps, not indented under nothing', edges.fav != null && edges.folder != null && Math.abs(edges.fav - edges.folder) <= 2, JSON.stringify(edges))
  // The ribbon's first icon sits on the sidebar's first line, Favorites' heading here, middle on middle (the owner, 6 Dec:
  // "ribbon icons dont start where side bar content starts").
  const mids = await h.evaluate(() => {
    const mid = (sel) => { const box = document.querySelector(sel)?.getBoundingClientRect(); return box && box.top + box.height / 2 }
    return { icon: mid('[data-ribbon] [data-ribbon-place]'), line: mid('[data-side-heading="pinned"]') }
  })
  check('the ribbon\'s first icon and the sidebar\'s first line sit on one line, within 1px', mids.icon != null && mids.line != null && Math.abs(mids.icon - mids.line) <= 1, JSON.stringify(mids))
  // A first-timer looking for "New folder" right-clicks the empty space under the tree: what can be made there, and
  // nothing about a Writing row that is not there (the owner, 5 Dec, of "Open" and "Move to ribbon" there: "does this
  // make sense"). A line's name runs on into its keycap ("New folder⌃⌘N"), so lines are found by how they start.
  // A long tree runs past the sidebar's foot (every fold shows all it holds), so they scroll to its end first; the tree
  // keeps a strip of empty space under its last row (pb-6) to aim at, however long it is.
  await h.evaluate(() => { const list = document.querySelector('aside nav').parentElement; list.scrollTop = list.scrollHeight })
  await h.waitForTimeout(500)
  const aim = await h.evaluate(() => {
    const tree = document.querySelector('[data-side-tab-tree]').getBoundingClientRect()
    const list = document.querySelector('aside nav').parentElement.getBoundingClientRect()
    return { x: tree.left + tree.width / 2, y: Math.min(tree.bottom, list.bottom) - 8 }
  })
  await h.mouse.click(aim.x, aim.y, { button: 'right' })
  const line = (start) => h.getByRole('menuitem', { name: new RegExp(`^${start}`) })
  await line('New folder').waitFor({ timeout: 3000 }).catch(() => undefined)
  check('a right click under Writing\'s tree offers “New page” and “New folder”', await line('New folder').isVisible() && await line('New page').isVisible())
  const rowLines = await h.$$eval('[role="menuitem"]', (all) => all.map((one) => one.textContent.trim()).filter((name) => /^(Open|Move to|Hide from)/.test(name)))
  check('and none of a row\'s lines: no “Open”, “Open in…”, “Move to ribbon” or “Move to sidebar”', rowLines.length === 0, rowLines.join(' | '))
  await h.keyboard.press('Escape')
  await h.waitForTimeout(300)
  // A little to the left, under the ribbon's last icon, is still the sidebar: the same plain menu (the owner, 6 Dec: "its
  // a bit trippy that right clicking on the sidebar gives me options but right clicking slightly to the left does not");
  // an icon keeps its own. With every place an icon, seventeen of them run past the ribbon's foot in this 800-high
  // window and it scrolls, so 40px under the last icon was the Map icon, whose own menu opened. Like the tree, the
  // ribbon is scrolled to its end first and the click goes in the empty strip it keeps under its last icon (pb-3).
  await h.evaluate(() => { const strip = document.querySelector('[data-ribbon]'); strip.scrollTop = strip.scrollHeight })
  await h.waitForTimeout(300)
  const under = await h.evaluate(() => { const icons = [...document.querySelectorAll('[data-ribbon] [data-ribbon-place]')].map((one) => one.getBoundingClientRect()); const strip = document.querySelector('[data-ribbon]').getBoundingClientRect(); const last = icons.at(-1); return { x: strip.left + strip.width / 2, y: Math.min(strip.bottom - 4, (last?.bottom ?? strip.top) + 40) } })
  // The last menu fades out first: a right click while it is still up goes to it, not to the ribbon.
  await h.waitForFunction(() => !document.querySelector('[role="menu"]'), null, { timeout: 3000 }).catch(() => undefined)
  await h.mouse.click(under.x, under.y, { button: 'right' })
  await line('New folder').waitFor({ timeout: 3000 }).catch(() => undefined)
  check('a right click under the ribbon\'s icons offers the same “New page”, “New folder”, “Customize the sidebar…”', await line('New folder').isVisible() && await line('New page').isVisible() && await line('Customize the sidebar').isVisible(), JSON.stringify(under))
  await h.keyboard.press('Escape')
  await h.waitForTimeout(300)
  await h.locator('[data-ribbon] [data-ribbon-place]').first().click({ button: 'right' })
  await h.waitForTimeout(400)
  check('an icon in the ribbon keeps its own menu (“Move to…”), not the empty space\'s', (await h.$$eval('[role="menuitem"]', (all) => all.some((one) => /^Move to/.test(one.textContent.trim())))) && !(await line('New folder').isVisible().catch(() => false)))
  await h.keyboard.press('Escape')
  await h.waitForTimeout(300)

  // Sources, once a line in Library's menu, is an icon: it opens its page, lit, no menu in between.
  await h.click('[data-ribbon-place="sources"]')
  await h.waitForTimeout(900)
  check('Sources\' own ribbon icon opens Sources, lit', (await h.$$('[data-ribbon-place="sources"][aria-current="page"]')).length === 1)
  // Tags and Files open their own pages, lit in the ribbon; the sidebar stays Writing's tree.
  for (const [id, name] of [['tags', 'Tags'], ['media', 'Files']]) {
    await h.click(`[data-ribbon-place="${id}"]`)
    await h.waitForTimeout(900)
    check(`${name}' icon opens the ${name} page, lit, the sidebar still Writing's tree`, (await h.$$(`[data-ribbon-place="${id}"][aria-current="page"]`)).length === 1 && (await h.$$('[data-side-tab-panel="articles"]')).length === 1)
  }
  // Recent's icon opens the Recent page: a gem opened just now leads it, under "Today".
  const gem = (await v('items', 'nugget')).find((one) => !one.private && !one.archivedAt)
  await c.send('nugget', gem.id)
  await h.waitForTimeout(1200)
  await h.click('[data-ribbon-place="recent"]')
  await h.waitForTimeout(1200)
  const recentPage = await h.evaluate(() => {
    const page = document.querySelector('[data-page="recent"] [data-recent-page]')
    return { head: page?.querySelector('[data-group-head]')?.getAttribute('data-group-head'), first: page?.querySelector('[data-id]')?.getAttribute('data-id') }
  })
  check('Recent\'s icon opens the Recent page, the gem just opened first under "Today"', recentPage.first === gem.id && /^Today/.test(recentPage.head ?? ''), JSON.stringify(recentPage))
  // The ribbon's places are named on pointing, and show the hand.
  await h.hover('[data-ribbon-place="calendar"]')
  await h.waitForTimeout(900)
  check('pointing at a ribbon icon names it', /Calendar/.test(await h.locator('[role="tooltip"]').first().innerText().catch(() => '')))
  check('every ribbon icon shows the hand', (await h.$$eval(RIBBON, (all) => all.filter((one) => getComputedStyle(one).cursor !== 'pointer').length)) === 0)

  // A power user reorders the ribbon by dragging an icon, as on a Mac's Dock (the owner, 6 Dec: "ribbon dnd needs to be
  // made more thoughtful and fitting to the situation"; it carried a full sidebar row with "Move here" over the tree,
  // and a line with a ring). Day's icon is taken down past Goals': in the hand it is the icon itself, a little bigger,
  // kept to the ribbon's line; the icons between glide up to open its gap; no line, nothing over the tree. Let go, the
  // order sticks, and is still so after quitting (checked below, after the reopen).
  // The ribbon was scrolled to its end above (the right click under its last icon), so Day's icon lies hidden under
  // its top edge: scrolled back up first, with the wheel over the ribbon, as a person would.
  const box = (sel) => h.locator(`[data-ribbon] ${sel}`).first().boundingBox()
  const strip = await h.locator('[data-ribbon]').boundingBox()
  await h.mouse.move(strip.x + strip.width / 2, strip.y + 120)
  for (let i = 0; i < 6 && (await h.evaluate(() => document.querySelector('[data-ribbon]').scrollTop)) > 0; i++) (await h.mouse.wheel(0, -400), await h.waitForTimeout(150))
  await h.waitForTimeout(400)
  check('the ribbon is scrolled back to its top', (await h.evaluate(() => document.querySelector('[data-ribbon]').scrollTop)) === 0)
  const from = await box('[data-ribbon-place="day"]')
  const to = await box('[data-ribbon-place="goals"]')
  const between = await box('[data-ribbon-place="today"]')
  const [x0, y0] = [from.x + from.width / 2, from.y + from.height / 2]
  await h.mouse.move(x0, y0)
  await h.mouse.down()
  for (let i = 1; i <= 4; i++) (await h.mouse.move(x0 + 1, y0 + i * 3), await h.waitForTimeout(16))
  // The hand drifts a little sideways on the way down, as a real one does: the icon stays on the ribbon's line.
  const y1 = to.y + to.height / 2 + 4
  for (let i = 1; i <= 12; i++) (await h.mouse.move(x0 + (i % 3) * 4, y0 + ((y1 - y0) * i) / 12), await h.waitForTimeout(30))
  await h.waitForTimeout(400)
  const mid = await h.evaluate(() => {
    const rect = (el) => el?.getBoundingClientRect()
    const held = rect(document.querySelector('.mf-drag-picture [data-lifted]'))
    const strip = rect(document.querySelector('[data-ribbon]'))
    return {
      icon: !!document.querySelector('.mf-drag-picture [data-lifted-icon]'),
      held: held && { w: Math.round(held.width), left: Math.round(held.left), right: Math.round(held.right) },
      strip: strip && { left: Math.round(strip.left), right: Math.round(strip.right) },
      words: document.querySelector('.mf-drag-picture')?.innerText.trim() ?? '',
      lines: document.querySelectorAll('[data-drop-line]').length,
      today: Math.round(rect(document.querySelector('[data-ribbon-place="today"]')).top)
    }
  })
  check('carried, Day is its own icon in the hand, no wider than the ribbon, saying nothing', mid.icon && mid.held?.w <= 44 && mid.words === '', JSON.stringify(mid))
  check('it keeps to the ribbon\'s line: nothing of it over the tree', !!mid.held && !!mid.strip && mid.held.right <= mid.strip.right + 4 && mid.held.left >= mid.strip.left - 4, JSON.stringify(mid))
  check('the icons it passed glide up to open its gap; no line is drawn', mid.today < between.y - 12 && mid.lines === 0, `Today's icon ${Math.round(between.y)} → ${mid.today}, lines ${mid.lines}`)
  await h.mouse.up()
  await h.waitForTimeout(900)
  const reordered = await ids(h, RIBBON)
  check('let go, Day sits just after Goals in the ribbon', reordered.indexOf('day') === reordered.indexOf('goals') + 1, reordered.join())

  // A person who wants Calendar a click away over the sidebar: its menu's “Move to top”. With Writing there, the top
  // holds two, and only now is it drawn as a group of tabs; Writing's tab is the sidebar's tree.
  await h.click('[data-ribbon-place="calendar"]', { button: 'right' })
  await menuLine(h, 'Move to top').waitFor({ timeout: 3000 }).catch(() => undefined)
  check('Calendar\'s menu offers the sidebar and the top, not the ribbon it is in', await menuLine(h, 'Move to top').isVisible() && await menuLine(h, 'Move to sidebar').isVisible() && !(await h.getByRole('menuitem', { name: /^Move to ribbon/ }).count()))
  await menuLine(h, 'Move to top').click()
  await h.waitForTimeout(900)
  check('Calendar went to the top: a group of two tabs, Writing then Calendar', (await ids(h, TABS)).join() === 'articles,calendar', (await ids(h, TABS)).join())
  check('the move is said, with Undo', /Calendar.*top/.test(await toastSays(h)))
  // Back by hand, dragged from the top onto the ribbon: the group goes with it, Writing alone is the sidebar again.
  const toRibbon = await carry(h, '[data-top-tab="calendar"]', '[data-ribbon]')
  check('carried over the ribbon, the card says “Move to ribbon”', /Move to ribbon/.test(toRibbon), toRibbon)
  await h.waitForTimeout(900)
  check('let go, Calendar is in the ribbon and the top is no group any more', (await ids(h, RIBBON)).includes('calendar') && (await h.$$('[data-top-tabs]')).length === 0)
  // The everyday way up, dragging: the top opens a place to let go while Review is carried, and takes it.
  const toTop = await carry(h, '[data-ribbon-place="review"]', '[data-top-tabs]')
  check('carried up, the top opens and the card says “Move to top”', /Move to top/.test(toTop), toTop)
  await h.waitForTimeout(900)
  check('let go there, Review is the top\'s second tab and gone from the ribbon', (await ids(h, TABS)).join() === 'articles,review' && !(await ids(h, RIBBON)).includes('review'), (await ids(h, TABS)).join())

  // Quit and open again: everything where it was left.
  await c.close()
  c = await sandbox({ width: 1200, height: 800, at: CALM_HOUR })
  ;({ h, v } = c)
  await h.waitForTimeout(1200)
  check('reopened: Review still at the top beside Writing, Calendar in the ribbon', (await ids(h, TABS)).join() === 'articles,review' && (await ids(h, RIBBON)).includes('calendar'), (await ids(h, TABS)).join())
  const kept = await ids(h, RIBBON)
  check('reopened: Day still just after Goals in the ribbon, where it was dragged', kept.indexOf('day') === kept.indexOf('goals') + 1, kept.join())

  // A person who never uses Files or Recent opens “Customize sidebar” and switches both off (the owner, 8 Dec, items 82
  // and 84: "bug", both still in the ribbon; and of the popover's rows, "i dont think these 2 work well together").
  // Both leave the ribbon at once; each count is a plain number beside its G keycaps, never a second grey box; and no
  // page's name is cut short with room to spare.
  await h.evaluate(() => { const strip = document.querySelector('[data-ribbon]'); strip.scrollTop = strip.scrollHeight })
  await h.waitForTimeout(300)
  const empty = await h.evaluate(() => { const icons = [...document.querySelectorAll('[data-ribbon] [data-ribbon-place]')].map((one) => one.getBoundingClientRect()); const strip = document.querySelector('[data-ribbon]').getBoundingClientRect(); return { x: strip.left + strip.width / 2, y: Math.min(strip.bottom - 4, (icons.at(-1)?.bottom ?? strip.top) + 40) } })
  await h.mouse.click(empty.x, empty.y, { button: 'right' })
  await h.getByRole('menuitem', { name: /^Customize the sidebar/ }).click()
  await h.locator('[data-customize-list]').waitFor({ timeout: 3000 }).catch(() => undefined)
  await h.waitForTimeout(500)
  const pop = await h.evaluate(() => {
    const chip = document.querySelector('[data-customize-list] [data-count-chip]')
    const cut = [...document.querySelectorAll('[data-customize-list] [data-show-row] span.flex-1')].filter((one) => one.scrollWidth > one.clientWidth + 1).map((one) => one.textContent)
    return { chipBack: chip ? getComputedStyle(chip).backgroundColor : null, cut }
  })
  check('Customize: a count is a plain number, no grey box beside the keycaps', pop.chipBack === 'rgba(0, 0, 0, 0)', String(pop.chipBack))
  check('Customize: every page\'s name shows whole', pop.cut.length === 0, pop.cut.join(' | '))
  for (const id of ['media', 'recent']) {
    await h.locator(`[data-customize-list] [data-show-row="${id}"] button[role="switch"]`).scrollIntoViewIfNeeded()
    await h.locator(`[data-customize-list] [data-show-row="${id}"] button[role="switch"]`).click()
    await h.waitForTimeout(500)
  }
  const afterOff = await ids(h, RIBBON)
  check('switched off, Files and Recent leave the ribbon too', !afterOff.includes('media') && !afterOff.includes('recent') && afterOff.includes('tags'), afterOff.join())
  await h.keyboard.press('Escape')
  await h.waitForTimeout(400)
  // Then Sources, from its own icon (item 83: "and why isnt there a remove"): “Hide from the ribbon”, said with the way
  // back (G J or ⌘K), and Undo puts it back where it was.
  await h.locator('[data-ribbon-place="sources"]').click({ button: 'right' })
  await menuLine(h, 'Hide from the ribbon').waitFor({ timeout: 3000 }).catch(() => undefined)
  check('a ribbon icon\'s menu has “Hide from the ribbon”', await menuLine(h, 'Hide from the ribbon').isVisible())
  await menuLine(h, 'Hide from the ribbon').click()
  await h.waitForTimeout(700)
  check('hidden, Sources leaves the ribbon', !(await ids(h, RIBBON)).includes('sources'))
  check('the hide is said with how to reach it still', /Sources.*hidden.*G J/.test(await toastSays(h)), await toastSays(h))
  await h.keyboard.press('g'); await h.keyboard.press('j')
  await h.waitForTimeout(700)
  check('G J still opens Sources, hidden', (await h.$$('[data-page="sources"]')).length > 0)
  await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click().catch(() => undefined)
  await h.waitForTimeout(700)
  check('Undo puts Sources back in the ribbon', (await ids(h, RIBBON)).includes('sources'))
  // Files and Recent back on, as the rest of the walk expects.
  await v('settings:set', { sidebarShown: [...new Set([...(await v('settings')).sidebarShown ?? [], 'media'])], sidebarGroupsOff: [] })
  await h.waitForTimeout(500)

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

  // The owner, 9 Dec ("bugs": a Notes first sidebar of bare icons beside an empty column, no names anywhere). A person
  // who hid Writing's row in the Haligtree look, Favorites off too, picks “Notes first” again. Writing's tree is that
  // look's sidebar itself, so it is there whatever Writing's switch said; every row beside the ribbon shows its name;
  // and “Customize sidebar” shows Writing's switch on, held, saying why.
  await v('settings:set', { sidebarShown: ((await v('settings')).sidebarShown ?? []).filter((id) => id !== 'articles'), sidebarGroupsOff: ['pinned'] })
  await h.waitForTimeout(600)
  check('Haligtree look, Writing hidden: no Writing row', (await h.$$(SIDE_ROW('Writing'))).length === 0)
  const notesAgain = h.locator('[data-choices="Sidebar look"] [data-choice="notes"]')
  await notesAgain.scrollIntoViewIfNeeded()
  await notesAgain.click()
  await h.waitForTimeout(900)
  check('Notes first with Writing switched off before: the sidebar is still Writing\'s tree', (await h.$$('[data-side-tab-panel="articles"] [data-side-folder]')).length > 0)
  const nameless = await h.$$eval('aside nav [data-side-row], aside nav [data-side-folder]', (all) => all.filter((one) => one.getBoundingClientRect().height > 0 && !one.innerText.trim()).map((one) => one.outerHTML.slice(0, 80)))
  const named = await h.$$eval('aside nav [data-side-row], aside nav [data-side-folder]', (all) => all.filter((one) => one.innerText.trim()).length)
  check('every place row in the sidebar shows its name, never an icon alone', nameless.length === 0 && named > 0, `${named} named, nameless: ${nameless.join(' | ')}`)
  await h.evaluate(() => { const strip = document.querySelector('[data-ribbon]'); strip.scrollTop = strip.scrollHeight })
  await h.waitForTimeout(300)
  const below = await h.evaluate(() => { const icons = [...document.querySelectorAll('[data-ribbon] [data-ribbon-place]')].map((one) => one.getBoundingClientRect()); const strip = document.querySelector('[data-ribbon]').getBoundingClientRect(); return { x: strip.left + strip.width / 2, y: Math.min(strip.bottom - 4, (icons.at(-1)?.bottom ?? strip.top) + 40) } })
  await h.mouse.click(below.x, below.y, { button: 'right' })
  await h.getByRole('menuitem', { name: /^Customize the sidebar/ }).click()
  await h.locator('[data-customize-list]').waitFor({ timeout: 3000 }).catch(() => undefined)
  await h.waitForTimeout(500)
  const writingSwitch = h.locator('[data-customize-list] [data-show-row="articles"] button[role="switch"]')
  check('Customize: Writing\'s switch is on and held in Notes first', (await writingSwitch.getAttribute('aria-checked')) === 'true' && await writingSwitch.isDisabled())
  await h.keyboard.press('Escape')
  await h.waitForTimeout(400)
  await v('settings:set', { sidebarLook: 'haligtree', sidebarShown: [...new Set([...((await v('settings')).sidebarShown ?? []), 'articles'])], sidebarGroupsOff: [] })
  await h.waitForTimeout(600)

  // The owner, 6 Dec ("if i set side bar to be on the rifht, then every time the app starts or reloads, i see it move /
  // animate from left to right - i dont want that"): set to the right, the page loads again, and every frame from its
  // first has the sidebar on the right, with no glide.
  await v('settings:set', { sidebarSide: 'right' }); await h.waitForTimeout(900)
  await h.addInitScript(() => {
    const seen = (window.__sideFrames = [])
    const until = performance.now() + 4000
    const tick = () => {
      const row = document.querySelector('[data-sidebar-side]')
      if (row) seen.push(`${row.getAttribute('data-sidebar-side')}${document.getAnimations().some((one) => one.effect?.target?.parentElement === row) ? '+glide' : ''}`)
      if (performance.now() < until) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await h.reload(); await h.waitForTimeout(5000)
  const frames = await h.evaluate(() => window.__sideFrames ?? [])
  check('reloaded with the sidebar on the right: every frame has it on the right, never gliding there', frames.length > 0 && frames.every((one) => one === 'right'), JSON.stringify([...new Set(frames)]) + ` over ${frames.length} frames`)
  await v('settings:set', { sidebarSide: 'left' })
  check('no page errors', c.errors.length === 0, c.errors.join(' | '))
} finally {
  await c.close()
}
done()
