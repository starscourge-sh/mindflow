// Folders, one tree for the whole book (src/main/folders.ts, side-folder-section.tsx, folder-view.tsx,
// folder-picker.tsx), along a person's path on the sandbox: make a folder from the sidebar and name it in place, keep
// a Writing page in it with "Move to…" (typed, ↵): beside the tree it stays in Writing's Pages naming its folder, and Recent names it too;
// keep a second page and a gem (a note too) in new Writing folders, each made from the picker's last row, open the
// folder (only what is in it), take a page out; Undo (⌘Z) of each. Folders live in Writing since 22 Nov: no Folders
// section, no "Not in a folder" row, no "All folders…" page.
// Frames of each surface in light and dark go to QA_SHOTS.
//
//   cp -cR <seeded sandbox> <copy>
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/folders.mjs
import { loadavg } from 'os'
import { mkdirSync, readFileSync } from 'fs'
import { iconMenu, pickKind, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
import { copiedText, paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
// The owner's own book (+owner): what only the example book lays down (Lines from books, the Rosetta Stone, Petrichor) is
// not there, so those steps say so and are skipped, never failed. The example book still fails without them.
const OWNER = !!process.env.OWNER_SETUP
const notInBook = (what) => console.log(`(not in the owner's book, skipped: ${what})`)
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1180, height: 800 })
const h = c.h
// Every wait capped, so a miss fails fast with its reason.
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)
const said = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent?.trim()).filter(Boolean).join(' | '))
const menu = async (target, line) => {
  await target.click({ button: 'right' })
  await wait(250)
  await h.getByRole('menuitem', { name: line }).first().click()
  await wait(350)
  // The menu blinks and goes, then the picker comes, about 270 ms after the press: a person types once it is up. Typed
  // sooner, “Quotes to keep” went to Gems' own keys, and its P took the gem's mark off (25 Dec).
  if (/Move to…/.test(String(line))) await h.locator('[data-folder-picker]').waitFor({ timeout: 4000 }).catch(() => {})
}
const shot = async (name) => shots && c.both(`${shots}/${name}`)
// Asked again until it holds (a save and its notice land a moment after the key), for at most 5 s.
const until = async (ask) => { for (let i = 0; i < 50; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
// Writing's own row in the sidebar: its folders hang under it, and it takes what leaves a folder.
const writingRow = () => h.locator('aside button[data-side-row][aria-label="Writing"]')
// Recent is a long list drawn as it scrolls (note-list.tsx `VirtualList`), as Pages' and Gems' are: a row not
// touched lately sits further down, so it is scrolled to, as a person would, at most 60 screens.
const reveal = async (sel) => {
  for (let i = 0; i < 60 && !(await h.locator(sel).count()); i++) {
    await h.evaluate(() => {
      // The list on show, Edited's or Notes' (Notes holds the questions too since kept things, so a note further down
      // is out of sight there as well).
      let box = (document.querySelector('[data-recent] [data-row]') ?? document.querySelector('[data-page="articles"] [data-row]'))?.parentElement
      while (box && !(box.scrollHeight > box.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement
      if (box) box.scrollTop += box.clientHeight * 0.8
    })
    await h.waitForTimeout(60)
  }
  return h.locator(sel)
}
// The walk runs in two parts, each its own launch under the 300 s a job may take (it took about 280 s whole on the main
// line, and kept things' scrolling through Gems took it past): first, folders made, kept in, moved and emptied; second,
// the rest of Writing and Gems around them. Unset, both run in one launch.
//   qa/run-one.sh out-x folders QA_ONLY=first|second
const ONLY = (process.env.QA_ONLY ?? 'first,second').split(',')
// The gem the first part files in “Wisdom”, which Gems' rows then name (the second part files one there itself when run alone).
let aGem = null
// Writing's own row takes what leaves a folder: no "Not in a folder" row anywhere (22 Nov).
const unfiledRow = writingRow()
// The sidebar's own list, where a right-click on its empty foot gives its menu.
const sideList = h.locator('aside [data-menu-room][data-row-drop="sidebar"]').first()
let seen = []
const drag = async (from, to, watch) => {
  // Writing's row at the sidebar's top first: with Journal's Week, Month and Year and the rest above it, the page
  // under Thesis sat under the sidebar's foot, and the press opened the book's menu instead of carrying it.
  if (!watch?.stay) await writingRow().evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await wait(300)
  const a = await from.boundingBox()
  const b = await to.boundingBox()
  await h.mouse.move(a.x + 30, a.y + a.height / 2)
  await h.mouse.down()
  // The card in the hand after each step: carried from the first move, over rows that are no place too, never coming and going.
  seen = []
  for (let i = 1; i <= 14; i++) {
    await h.mouse.move(a.x + 30 + (b.x + 40 - a.x - 30) * (i / 14), a.y + a.height / 2 + (b.y + b.height / 2 - a.y - a.height / 2) * (i / 14))
    await wait(30)
    seen.push(await h.locator('[data-split-card]').count())
  }
  await wait(250)
  if (shots) await h.screenshot({ path: `${shots}/tree-drag-${to === unfiledRow ? 'out' : 'across'}.png` })
  // Every frame from here, read where the page's row stands (under which folder) and whether the notice is up: at most
  // 240 frames, then the watch stops itself.
  // `there` and `here` (CSS): where it goes and where it was, when the two are not folders of the tree.
  if (watch) await h.evaluate(({ id, from: was, to: into, there, here }) => {
    const frames = (window.__landing = [])
    let dropped = false
    window.addEventListener('pointerup', () => void (dropped = true), { capture: true, once: true })
    const look = () => {
      const under = [...document.querySelectorAll(`aside [data-side-thing="${id}"]`)].map((one) => one.closest('[data-folder-group]')?.getAttribute('data-folder-group') ?? 'loose')
      // The carried card itself, seen on its way down; and the row's old place, empty (its words out of sight) or not.
      const card = [...document.querySelectorAll('[data-landing]')].some((one) => { const box = one.getBoundingClientRect(); return Number(getComputedStyle(one).opacity) > 0.5 && box.width > 40 && box.height > 8 })
      const emptied = !!document.querySelector('[data-carried-from]')
      const toast = [...document.querySelectorAll('[role="status"]')].some((one) => /Moved|Favorites/.test(one.textContent ?? ''))
      // A row carried off is never drawn again where it was taken, not even a copy of it fading out (22 Dec).
      if (there) frames.push({ dropped, into: !!document.querySelector(there), was: !!here && !!document.querySelector(here), ghost: !!document.querySelector('[data-page] [data-crumple]:not(.fixed *)'), toast, card, emptied })
      else frames.push({ dropped, into: under.includes(into), was: under.includes(was), toast, card, emptied })
      if (frames.length < 240) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  }, watch)
  await h.mouse.up()
  await wait(700)
}
// At its new place in the first frame after the let-go; or its card seen landing there, its old place empty, and at its new
// place in the second.
const inPlaceAtOnce = ([one, two]) => {
  const there = (frame) => !!frame?.into && !frame.was
  return there(one) || (!!one?.card && one.emptied && there(two))
}
try {
  if (ONLY.includes('first')) {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  // One place: no Folders section of its own, Writing holds the folders.
  check('the sidebar has no Folders section: Writing holds the folders', (await h.locator('[data-side-section-handle="folders"]').count()) === 0)
  check('no "Not in a folder" or "All folders…" row in the sidebar', await h.evaluate(() => ![...document.querySelectorAll('aside [data-side-row]')].some((one) => /Not in a folder|All folders/.test(one.textContent ?? ''))))
  check('every sidebar name is one line, cut with an ellipsis', await h.evaluate(() => [...document.querySelectorAll('aside nav [data-side-row]')].every((one) => one.getBoundingClientRect().height <= 40)))
  // A name cut short is said whole on a hover, beside its row: over it, the tip hid the row above ("Films and books" stood
  // on “Writing”, 19 Dec).
  const cutName = await h.evaluate(() => {
    for (const row of document.querySelectorAll('[data-side-scroll] button[data-side-row]')) {
      const at = row.getBoundingClientRect(), [x, y] = [at.left + 60, at.top + at.height / 2]
      if (row.contains(document.elementFromPoint(x, y)) && [...row.querySelectorAll('.truncate')].some((name) => name.scrollWidth > name.clientWidth + 1)) return { x, y }
    }
    return null
  })
  if (!cutName) check('the sidebar has a name cut short, to hover', false)
  else {
    await h.mouse.move(cutName.x, cutName.y); await wait(900)
    const tip = await h.evaluate(() => {
      const box = document.querySelector('[data-title-tips]')
      const at = box?.getBoundingClientRect()
      return at && { said: box.innerText, over: [...document.querySelectorAll('[data-side-scroll] [data-side-row]')].filter((one) => { const r = one.getBoundingClientRect(); return r.height && at.left < r.right - 1 && at.right > r.left + 1 && at.top < r.bottom - 1 && at.bottom > r.top + 1 }).map((one) => one.innerText.trim()) }
    })
    check('a sidebar name cut short is said whole on a hover, beside its row and over no other', !!tip?.said && tip.over.length === 0, JSON.stringify(tip))
    await h.mouse.move(700, 400); await wait(300)
  }

  // The owner, 7 Dec: "why the heck cant i right click on the side bar". A right-click on the sidebar's empty space,
  // under its last row, gives the sidebar's own menu in this look too (not only the writing-focused one).
  // A full sidebar (the sandbox's, the owner's ~1,000 notes) has its empty space only at its foot: scrolled there by the
  // wheel as a person would, then a right-click under the last row.
  const sideBox = await sideList.boundingBox().catch(() => null)
  if (sideBox) {
    await h.mouse.move(sideBox.x + sideBox.width / 2, sideBox.y + sideBox.height / 2)
    for (let i = 0; i < 40 && (await sideList.evaluate((one) => one.scrollTop + one.clientHeight < one.scrollHeight - 1)); i++) {
      await h.mouse.wheel(0, 600)
      await wait(120)
    }
    await wait(400)
  }
  const space = await h.evaluate(() => {
    const list = document.querySelector('aside [data-menu-room][data-row-drop="sidebar"]')
    if (!list) return { why: 'no sidebar list' }
    const box = list.getBoundingClientRect()
    const rows = [...list.querySelectorAll('[data-side-row], [data-side-section]')].map((one) => one.getBoundingClientRect()).filter((one) => one.height > 0)
    const below = Math.max(box.top, ...rows.map((one) => one.bottom))
    // At least a row's gap of room: the list's own foot under its last row (12px, more at a larger app size).
    if (box.bottom - below < 8) return { why: `no empty space under the rows (${Math.round(box.bottom - below)} px; the list scrolled ${Math.round(list.scrollTop)} of ${Math.round(list.scrollHeight - list.clientHeight)} px, on ${[...document.querySelectorAll('[data-page]')].filter((one) => one.getBoundingClientRect().height > 0).map((one) => one.getAttribute('data-page')).join(', ')})` }
    const x = box.left + box.width / 2
    const y = below + (box.bottom - below) / 2
    const hit = document.elementFromPoint(x, y)
    return !hit || !list.contains(hit) ? { why: `the foot is covered by ${hit?.tagName ?? 'nothing'}` } : hit.closest('[data-side-row], [data-side-section]') ? { why: 'the empty space is under a row' } : { x, y }
  })
  if (space.x === undefined) check('a right-click on the sidebar\'s empty space gives the sidebar\'s own menu', false, space.why)
  else {
    await h.mouse.click(space.x, space.y, { button: 'right' })
    await wait(300)
    const offered = await h.locator('[data-slot="context-menu-content"]').first().textContent().catch(() => '')
    check('a right-click on the sidebar\'s empty space gives the sidebar\'s own menu', /New note/.test(offered ?? '') && /Customize sidebar/.test(offered ?? ''), offered?.slice(0, 120))
    // A line's keys and its tick end at the menu's right edge, one under the other: “Blur private notes” had its tick against its words.
    const ends = await h.evaluate(() => [...document.querySelectorAll('[data-slot="context-menu-content"] [data-menu-trail]')].map((end) => {
      const row = end.closest('[role^="menuitem"]')
      return { line: row.textContent, short: Math.round(row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight) - end.getBoundingClientRect().right) }
    }))
    check('in it, each line’s keys and tick stand at the right edge', ends.some((one) => /Blur private notes/.test(one.line)) && ends.every((one) => Math.abs(one.short) <= 1), JSON.stringify(ends))
    // Grouped in labelled islands, as every menu is (the owner, 20 Dec: "it does not match any of our recent work"), the
    // book's colours one row of dots and “Import” one line, the whole menu inside the window: never fourteen loose lines.
    const spaceShape = await h.evaluate(() => {
      const menu = document.querySelector('[data-slot="context-menu-content"]')
      if (!menu) return null
      const box = menu.getBoundingClientRect()
      const loose = [...menu.querySelectorAll('[role^="menuitem"]')].filter((one) => !one.closest('[data-menu-group]')).length
      return { groups: [...menu.querySelectorAll('[data-menu-group]')].map((one) => one.getAttribute('data-menu-group')), loose, top: Math.round(box.top), bottom: Math.round(box.bottom), tall: innerHeight }
    })
    check('the sidebar\'s menu is in islands (New, Sidebar, On screen), no line loose, whole in the window', !!spaceShape && ['New', 'Sidebar', 'On screen'].every((one) => spaceShape.groups.includes(one)) && spaceShape.loose === 0 && spaceShape.top >= 0 && spaceShape.bottom <= spaceShape.tall, JSON.stringify(spaceShape))
    await h.keyboard.press('Escape')
    await wait(250)
  }
  // The same menu from the sidebar's top (the owner, 24 Dec: "should open on right click of here too"): on Search, and on the
  // bare strip above it, which also moves the window.
  for (const [where, spot] of [['Search', 'aside [data-tour="search"]'], ['the strip above Search', 'aside [data-side-top] > [data-drag-strip]']]) {
    const top = await h.locator(spot).first().boundingBox()
    if (top) await h.mouse.click(top.x + top.width / 2, top.y + top.height / 2, { button: 'right' })
    await wait(300)
    const given = await h.locator('[data-slot="context-menu-content"]').first().textContent({ timeout: 1000 }).catch(() => '')
    check(`a right-click on ${where} gives the sidebar's own menu`, /New note/.test(given ?? '') && /Customize sidebar/.test(given ?? ''), given?.slice(0, 80))
    await h.keyboard.press('Escape')
    await wait(250)
  }
  // Back to the sidebar's top, by the wheel, for Writing's rows below.
  if (sideBox) {
    await h.mouse.move(sideBox.x + sideBox.width / 2, sideBox.y + sideBox.height / 2)
    for (let i = 0; i < 40 && (await sideList.evaluate((one) => one.scrollTop > 0)); i++) {
      await h.mouse.wheel(0, -600)
      await wait(120)
    }
    await wait(400)
  }

  // Under Notes first (the owner's own look) Writing has no row of its own: the Haligtree look, picked from the book
  // menu as a person picks it; the List part below goes back to Notes first the same way.
  if ((await c.v('settings')).sidebarLook === 'notes') {
    await h.locator('aside button:has([data-sidebar-book-name])').first().click(); await wait(400)
    await h.locator('[data-look-pick="haligtree"]').click(); await wait(900)
  }
  // Make one from Writing's right-click, named in place under Writing.
  await menu(writingRow(), 'New folder')
  await wait(500)
  const field = h.locator('input[data-folder-name]')
  check('a new folder is named in place', await field.isVisible())
  await field.fill('Thesis')
  await h.keyboard.press('Enter')
  await wait(600)
  const thesis = (await c.v('folders')).find((one) => one.name === 'Thesis')
  check('it is made, and in the sidebar under Writing', !!thesis && (await h.locator(`[data-side-folders-section] [data-side-folder="${thesis?.id}"]`).isVisible()))
  await shot('sidebar')

  // A page in Writing, kept in it with the picker: right-click, type, ↵.
  await c.go('articles')
  // Writing's page lists its folders first whether the sidebar's tree is beside it or hidden (⌘B): left to the tree, they
  // showed only once the sidebar was closed (the owner, 18 Dec: "why are they only appearing if i close the sidebar").
  const thesisRow = h.locator(`[data-page="articles"] [data-folder-rows] [data-folder-open="${thesis.id}"]`)
  check('beside the sidebar\'s tree, Writing\'s page lists its folders too, Thesis among them', await until(async () => (await thesisRow.count()) === 1))
  await h.keyboard.press('Meta+b')
  check('with the sidebar hidden, its folders are the page\'s rows', await until(async () => (await thesisRow.count()) === 1))
  // A page carried by hand onto Thesis in Writing's own list: the folder lights by a thin line, never a filled block, as
  // the sidebar's places do (the owner, 19 Dec, yes to the same line everywhere). Escape puts it back.
  {
    const page = await h.evaluate(() => { const one = [...document.querySelectorAll('[data-page="articles"] [data-sortable-id]')].find((el) => !el.closest('[data-folder-rows]') && el.getBoundingClientRect().height > 20 && el.getBoundingClientRect().top > 80); const b = one?.getBoundingClientRect(); return b ? { x: b.left + 40, y: b.top + b.height / 2 } : null })
    const to = await thesisRow.boundingBox().catch(() => null)
    if (!page || !to) check('Writing\'s list has a page to carry onto Thesis', false, JSON.stringify({ page, to }))
    else {
      await h.mouse.move(page.x, page.y); await h.mouse.down()
      for (let i = 1; i <= 14; i++) { await h.mouse.move(page.x + ((to.x + 60 - page.x) * i) / 14, page.y + ((to.y + to.height / 2 - page.y) * i) / 14); await wait(40) }
      await wait(350)
      // The line is on the folder's own row, never round it and all its notes (19 Dec), so it is read there.
      const lit = await h.evaluate(() => [...document.querySelectorAll('[data-page="articles"] :is([data-queue-hot], [data-drop-hot], [data-nest-hot])')].flatMap((el) => [el, ...el.querySelectorAll('.mf-drop-place[data-keep-drop]')]).map((el) => ({ fill: getComputedStyle(el).backgroundColor, line: getComputedStyle(el).boxShadow })))
      check('a page carried onto a folder in Writing\'s list: the folder lights by a thin line and no fill', lit.length > 0 && lit.every((one) => /rgba\(.*,\s*0\)|transparent/.test(one.fill)) && lit.some((one) => /inset/.test(one.line)), JSON.stringify(lit))
      // The hand at rest, what letting go does is said whole: “Move into “Thesis”” ran off the window's edge until the hand moved again (22 Dec).
      const label = await h.evaluate(() => { const one = document.querySelector('[data-split-card] [data-drag-label]'); return one ? { words: one.textContent, over: Math.round(one.getBoundingClientRect().right - innerWidth) } : null })
      check('…and its words are whole in the window, the hand at rest', !!label && /Thesis/.test(label.words) && label.over <= 0, JSON.stringify(label))
      // Back over where it was taken and let go there: put back, whatever Escape did, so Thesis is as it was for the rest.
      await h.keyboard.press('Escape'); await h.mouse.move(page.x, page.y, { steps: 10 }); await h.mouse.up(); await wait(700)
    }
  }
  // A folder inside a folder wears its fold where its parent does: just left of its drawing, on show without pointing,
  // never at the right beside "···" (the owner, 16 Dec: Renaissance's chevron on the right, every other folder's on the left).
  {
    const at = async (name) => {
      const row = h.locator(`[data-page="articles"] [data-folder-rows] [data-folder-open][data-folder-name="${name}"]`).first()
      const id = await row.getAttribute('data-folder-open', { timeout: 4000 }).catch(() => null)
      return id && { id, row }
    }
    const fold = (id) => h.locator(`[data-page="articles"] [data-folder-page-fold="${id}"]`)
    const place = (one) => h.evaluate((id) => {
      const row = document.querySelector(`[data-page="articles"] [data-folder-open="${id}"]`)
      const tile = row?.querySelector('[data-row-mark]')?.getBoundingClientRect()
      const chev = document.querySelector(`[data-page="articles"] [data-folder-page-fold="${id}"]`)
      const box = chev?.getBoundingClientRect()
      return tile && box ? { gap: Math.round(tile.left - box.right), shown: Number(getComputedStyle(chev.parentElement).opacity) > 0.9 && Number(getComputedStyle(chev).opacity) > 0.9 } : null
    }, one.id)
    // The sandbox's History holds Renaissance; another book (the owner's, +owner) has its own names, so there the first
    // folder whose fold shows a folder inside it is the pair (it found neither name there and read nothing: 18 Dec).
    const ids = () => h.evaluate(() => [...document.querySelectorAll('[data-page="articles"] [data-folder-rows] [data-folder-open]')].map((one) => one.getAttribute('data-folder-open')))
    let parent = await at('History'), child = null
    if (parent) {
      await fold(parent.id).click(); await wait(600)
      child = await at('Renaissance')
    } else {
      const folds = await h.evaluate(() => [...document.querySelectorAll('[data-page="articles"] [data-folder-page-fold]')].map((one) => one.getAttribute('data-folder-page-fold')))
      for (const id of folds.slice(0, 8)) {
        const before = await ids()
        await fold(id).click(); await wait(600)
        const added = (await ids()).filter((one) => !before.includes(one))
        if (added.length) { parent = { id }; child = { id: added[0] }; break }
        await fold(id).click(); await wait(300)
      }
    }
    if (!parent || !child) console.log('NOTE  no folder inside a folder in this book: the nested fold is not read here')
    else {
      const outer = await place(parent)
      const inner = await place(child)
      if (shots) await h.screenshot({ path: `${shots}/folders-nested-fold.png` })
      check('a folder inside a folder (Renaissance in History) has its fold left of its drawing, on show, as History does',
        !!outer && !!inner && inner.gap >= 0 && inner.gap <= 2 && Math.abs(inner.gap - outer.gap) <= 1 && inner.shown, JSON.stringify({ outer, inner }))
      await fold(parent.id).click()
      await wait(400)
    }
  }
  await h.keyboard.press('Meta+b')
  check('the sidebar back, the page keeps its folders', await until(async () => (await thesisRow.count()) === 1))
  // The owner, 16 Dec ("this is an obvious bug"): with Writing's row unfolded in the sidebar the page's tabs read "Edited
  // Gems", Pages gone and the rest moved under the pointer; folded, "Pages Gems Edited". The tabs are the folder's own,
  // whatever the sidebar shows: an everyday user folds and unfolds Writing's row and the tab row stays word for word,
  // with Pages first, and Edited never wears Pages' head ("Writing", "New folder").
  const tabWords = async () => (await h.locator('[data-folder-kinds] [role="tab"]').allTextContents()).map((one) => one.trim()).join(' | ')
  const writingFold = h.locator('aside [data-folders-fold="writing"]').first()
  if ((await writingFold.getAttribute('aria-expanded').catch(() => null)) !== 'true') { await writingFold.click().catch(() => {}); await wait(600) }
  const tabsUnfolded = await tabWords()
  await writingFold.click().catch(() => {}); await wait(700)
  const tabsFolded = await tabWords()
  check('Writing\'s tab row is the same with its sidebar row folded and unfolded, Notes first', !!tabsFolded && tabsFolded === tabsUnfolded && /^Notes/.test(tabsUnfolded), JSON.stringify({ tabsUnfolded, tabsFolded }))
  // Folded, then left and opened again: Writing's folders unfold in the sidebar as its page opens, with no setting to ask
  // for it (the owner, 17 Dec: "unnecesary settings if i open something, and its inside of a folder or anything, i want it revealed").
  await c.go('nuggets'); await wait(500); await c.go('articles'); await wait(700)
  check('Writing folded in the sidebar, then opened again from elsewhere: its folders unfold there', (await writingFold.getAttribute('aria-expanded').catch(() => null)) === 'true', await writingFold.getAttribute('aria-expanded').catch(() => 'no row'))
  if ((await writingFold.getAttribute('aria-expanded').catch(() => null)) !== 'true') { await writingFold.click().catch(() => {}); await wait(600) }
  await h.locator('[data-folder-kinds] [role="tab"]', { hasText: /^Edited/ }).first().click().catch(() => {}); await wait(600)
  check('Edited has no folder head over it ("Writing", "New folder")', (await h.locator('[data-page="articles"] [data-folders-title], [data-page="articles"] [data-folders-new-page]').count()) === 0)
  await h.locator('[data-folder-kinds] [role="tab"]', { hasText: /^Notes/ }).first().click().catch(() => {}); await wait(600)
  const filedNow = await c.v('folders:of', 'captures')
  // One not in Favorites yet: a later step puts it there.
  const kept = new Set((await c.v('pins')).map((one) => one.id))
  const page = (await c.writing()).find((one) => !filedNow[one.id] && !kept.has(one.id))?.id
  const row = await reveal(`[data-page="articles"] button[data-row][data-id="${page}"]`)
  await menu(row, /^Move to…/)
  check('"Move to…" opens the picker', await h.locator('[data-folder-picker]').isVisible())
  // Before typing, a note's picker (the owner's, 19 Dec: "at scale they will want to search", "i like the 'recents' bit"):
  // its field says “Find a folder…”, then “Writing, at the top”, and every folder under “All folders”.
  const before = await h.evaluate(() => {
    const box = document.querySelector('[data-folder-picker]')
    return {
      field: box?.querySelector('input')?.getAttribute('placeholder') ?? '',
      top: box?.querySelector('[data-folder-top]')?.textContent.trim() ?? '',
      groups: [...(box?.querySelectorAll('[data-menu-group]') ?? [])].map((one) => one.dataset.menuGroup)
    }
  })
  check('the note\'s picker opens on “Find a folder…”, “Writing, at the top” and “All folders”, before any folder is used', before.field === 'Find a folder…' && before.top === 'Writing, at the top' && before.groups.at(-1) === 'All folders' && before.groups[0] === 'Writing', JSON.stringify(before))
  // Beside the row it was asked from, the window never dimmed (the gate's first rule).
  // Read once the card has grown to its size: measured on its way in, it stood 25 to 29px off the foot (22 Dec).
  const spot = await h.evaluate(async (id) => {
    for (let n = 0, was = 0, same = 0; n < 60 && same < 4; n++) {
      const wide = document.querySelector('[data-folder-picker]')?.getBoundingClientRect().width ?? 0
      same = wide === was ? same + 1 : 0; was = wide
      await new Promise((done) => requestAnimationFrame(done))
    }
    const row = document.querySelector(`[data-row][data-id="${id}"]`)?.getBoundingClientRect()
    const pick = document.querySelector('[data-folder-picker]')?.getBoundingClientRect()
    const dim = [...document.querySelectorAll('body *')].some((one) => { const s = getComputedStyle(one); return s.position === 'fixed' && one.getBoundingClientRect().width >= innerWidth - 2 && one.getBoundingClientRect().height >= innerHeight - 2 && /rgba\(0, 0, 0, 0\.[1-9]/.test(s.backgroundColor) })
    const side = document.querySelector('aside')?.getBoundingClientRect()
    return row && pick ? { top: Math.round(pick.top - row.top), foot: Math.round(innerHeight - pick.bottom), width: Math.round(pick.width), sidebar: Math.round(side?.width ?? 0), right: pick.left > row.left + 40, dim } : null
  }, await row.getAttribute('data-id'))
  // As the sidebar's own cards: about its width, to the right of where it was asked, its top level with the row.
  // Level with its row, or (a row low in the window, under Writing's folders) lifted only as far as keeps it in the window.
  check('the picker is the sidebar card: beside the row, its top level with it (or lifted just clear of the window\'s foot), the window not dimmed', !!spot && (Math.abs(spot.top) <= 8 || (spot.top < 0 && spot.foot <= 24)) && spot.width <= spot.sidebar + 40 && spot.right && !spot.dim, JSON.stringify(spot))
  await shot('picker')
  await h.keyboard.type('thes')
  await wait(200)
  await h.keyboard.press('Enter')
  await wait(700)
  check('↵ keeps it there, said with its notice', await until(async () => /Moved the note into “Thesis”/.test(await said())), await said())
  check('it is in Thesis', await until(async () => (await c.v('folders:of', 'captures'))[page] === thesis.id), JSON.stringify((await c.v('folders:of', 'captures'))[page] ?? null))
  // Beside the sidebar's tree, Writing's Pages holds what is in no folder: kept in Thesis, it leaves Pages for Thesis's fold.
  check('kept in Thesis, it leaves Writing\'s Notes', await until(async () => (await h.locator(`[data-page="articles"] button[data-row][data-id="${page}"]`).count()) === 0))
  // ⌘Z puts it back.
  await h.keyboard.press('Meta+z')
  await wait(700)
  check('⌘Z takes it out again', await until(async () => !(await c.v('folders:of', 'captures'))[page]), JSON.stringify((await c.v('folders:of', 'captures'))[page] ?? null))
  // The same from inside the note: written in, ⇧⌘M moves the note itself (its own menu names the key for it, and with the
  // caret in its words it did nothing, 22 Dec). Undo puts it back.
  {
    const own = await reveal(`[data-page="articles"] button[data-row][data-id="${page}"]`)
    await own.click(); await wait(900)
    // Its own words, the first box in its page: the last is “A thought for later…”.
    await h.locator(`[data-open="${page}"] .tiptap.ProseMirror`).first().click(); await wait(300)
    const inside = await h.evaluate(() => !!document.activeElement?.closest('.note-pane[data-open] .tiptap') && !document.activeElement.closest('[data-composer]'))
    await h.keyboard.press('Shift+Meta+m'); await wait(500)
    const up = await h.locator('[data-folder-picker]').isVisible()
    await h.keyboard.type('thes'); await wait(200)
    // Every frame from the ↵: which note's page is on show, and the count in its bar. The next note was told of as it was
    // made, still out of sight, and the bar of the one on show said its lines and words (“55 lines” became “1 line”, 24 Dec).
    await h.evaluate(() => {
      const seen = (window.__sizes = []), from = performance.now()
      const look = () => {
        const open = document.querySelector('.note-pane[data-open]')?.dataset.open, said = [...document.querySelectorAll('[data-note-size]')].find((one) => one.checkVisibility())?.getAttribute('aria-label') ?? null
        if (open && said && (seen.at(-1)?.open !== open || seen.at(-1)?.said !== said)) seen.push({ open, said, at: Math.round(performance.now() - from) })
        if (performance.now() - from < 2500) requestAnimationFrame(look)
      }
      look()
    })
    await h.keyboard.press('Enter'); await wait(700)
    check('⇧⌘M with the caret in an open note: the folder picker opens, and the folder picked takes that note', inside && up && await until(async () => (await c.v('folders:of', 'captures'))[page] === thesis.id), JSON.stringify({ inside, up, at: (await c.v('folders:of', 'captures'))[page] ?? null }))
    const sizes = await h.evaluate(() => window.__sizes)
    check('…and while it goes, its bar never counts the next note\'s words', new Set(sizes.map((one) => one.open)).size === sizes.length, sizes.map((one) => `${one.at} ms ${one.open.slice(-6)}: ${one.said}`).join(' | '))
    await h.locator('[data-toast]').getByRole('button', { name: /Undo/ }).first().click(); await wait(700)
    check('…and Undo puts it back at Writing\'s top', await until(async () => !(await c.v('folders:of', 'captures'))[page]))
    await c.go('articles'); await wait(700)
  }
  // Again, from its own row (in Pages, not necessarily first).
  await menu(await reveal(`[data-page="articles"] button[data-row][data-id="${page}"]`), /^Move to…/)
  await h.keyboard.type('Thesis')
  await h.keyboard.press('Enter')
  await wait(700)
  check('kept in Thesis again', await until(async () => (await c.v('folders:of', 'captures'))[page] === thesis.id))
  // Sent from another window (a note's own window, a link in the box): it opens in Thesis, where it lives. The handler for
  // what other windows send kept the lists of the window's first draw, when Writing's folders were still empty, and
  // opened it at Writing's top (home.tsx `sentTo`).
  await c.go('nuggets'); await wait(500)
  await c.send('capture', page)
  const sentChip = await until(async () => ((await h.locator('[data-page="folders"] [data-place-chip]').first().textContent({ timeout: 500 }).catch(() => '')) ?? '').includes('Thesis') || null)
  check('a note in Thesis sent from another window opens in Thesis, not at Writing\'s top', !!sentChip, JSON.stringify({ folders: await h.locator('[data-page="folders"]').count(), articles: await h.locator('[data-page="articles"]').count() }))
  await c.go('articles'); await wait(700)
  // Edited lists it, wherever it is kept, naming its folder on its meta line. Called "Edited", never "Recent", which is the
  // Recent page's word for what was opened lately (13 Dec: one meaning a word).
  const kindWords = await h.$$eval('[data-folder-kinds] [data-chip]', (all) => all.map((one) => one.textContent.trim())).catch(() => [])
  check('Writing\'s newest-edited tab is called "Edited", not "Recent"', kindWords.some((one) => /^Edited/.test(one)) && !kindWords.some((one) => /^Recent/.test(one)), kindWords.join(' | '))
  await h.locator('[data-folder-kinds] [data-chip]', { hasText: /^Edited/ }).first().click({ timeout: 1500 }).catch(() => {}) // the only tab when no gem exists
  await wait(700)
  check('Edited lists it, naming Thesis', ((await (await reveal(`[data-page="articles"] button[data-row][data-id="${page}"]`)).locator('[data-row-folder]').textContent({ timeout: 2000 }).catch(() => '')) ?? '').includes('Thesis'))
  await shot('writing-recent')

  // A second page, into a new Writing folder made from the picker's last row: "Reading list", Writing's, as the
  // page it was made for. (Writing and Gems keep their folders apart since 17 Dec: a folder is its own page's.)
  await h.locator('[data-folder-kinds] [role="tab"]', { hasText: /^Notes/ }).first().click().catch(() => {}); await wait(600)
  const filedThen = await c.v('folders:of', 'captures')
  const page2 = (await c.writing()).filter((one) => !filedThen[one.id] && one.id !== page).at(-1)?.id
  await menu(await reveal(`[data-page="articles"] button[data-row][data-id="${page2}"]`), /^Move to…/)
  await h.keyboard.type('Reading list')
  await wait(200)
  check('the picker\'s last row offers the new folder', /New folder “Reading list”/.test((await h.locator('[data-folder-new-pick]').textContent()) ?? ''))
  // Its last row pressed, as the person does: ↵ takes the top match, and a book with a folder named like it (the owner's
  // "reading-list") would put the page there instead of making the new one.
  await h.locator('[data-folder-new-pick]').click()
  await wait(800)
  const reading = await until(async () => (await c.v('folders')).find((one) => one.name === 'Reading list'))
  check('one step makes a Writing folder and keeps the page in it', await until(async () => reading?.side === 'writing' && (await c.v('folders:of', 'captures'))[page2] === reading.id), JSON.stringify(reading ?? null))

  // A gem is a note (kept things, 19 Dec): from Gems' row, "Move to…" offers Writing's one tree, Thesis too; a new
  // folder made from the picker's last row is a Writing folder, and the gem, kept there, is still on Gems, which lists
  // every gem wherever its note lives. Gems has no folders of its own.
  await c.go('nuggets')
  const gemRow = h.locator('[data-page="nuggets"] button[data-row]').first()
  const gem = await gemRow.getAttribute('data-id')
  // Someone quick types the folder's name before the menu has gone: its letters choose no other line. A P took
  // the gem's mark off and the picker never came (25 Dec).
  await gemRow.click({ button: 'right' }); await wait(250)
  await h.getByRole('menuitem', { name: /^Move to…/ }).first().click(); await wait(170); await h.keyboard.press('p')
  check('a letter typed as the menu goes chooses no other line: “Move to…” still opens the folders, and the gem is still a gem',
    await until(() => h.locator('[data-folder-picker]').isVisible()) && !!(await c.v('item', gem))?.rememberedAt)
  await h.keyboard.press('Escape'); await wait(400)
  await menu(gemRow, /^Move to…/)
  check('a gem\'s picker offers Writing\'s folders, Thesis among them', await h.locator('[data-folder-picker]').isVisible() && (await h.locator(`[data-folder-pick="${thesis.id}"]`).count()) === 1)
  await h.keyboard.type('Quotes to keep')
  await wait(200)
  await h.locator('[data-folder-new-pick]').click()
  await wait(800)
  const quotes = await until(async () => (await c.v('folders')).find((one) => one.name === 'Quotes to keep'))
  check('one step makes a Writing folder and keeps the gem\'s note in it', await until(async () => quotes?.side === 'writing' && (await c.v('folders:of', 'captures'))[gem] === quotes.id), JSON.stringify(quotes ?? null))
  // A gem is a note, so its folder holds “1 note”, on its row as on its own page (22 Dec: the row said “1 gem”).
  check('its folder holds one note, not “1 gem”', (await c.v('folders')).find((one) => one.id === quotes?.id)?.notes === 1)
  check('kept there, the gem is still on Gems', await until(async () => (await h.locator(`[data-page="nuggets"] button[data-row][data-id="${gem}"]`).count()) === 1))
  check('and Gems draws no folder: the new one stands in Writing\'s tree', (await h.locator(`[data-page="nuggets"] [data-folder-open]`).count()) === 0 && await until(async () => (await h.locator(`aside [data-side-folder="${quotes?.id}"]`).count()) > 0))


  // The folder's page is Writing's own list, holding only what the folder keeps: a second page, both in a group.
  const pages = (await c.writing()).filter((one) => one.id !== page).slice(0, 1).map((one) => one.id)
  await c.v('folders:file', pages.map((id) => ({ type: 'capture', id })), thesis.id)
  await c.v('groups:arrange', 'writing', { top: ['g:qa-deep'], groups: { 'qa-deep': [page, pages[0]] }, make: { id: 'qa-deep', name: 'Deep dives' } })
  await h.locator(`[data-side-folder="${thesis.id}"]`).click({ modifiers: ['Meta'] })
  await wait(1200)
  const rows = () => h.locator('[data-page="folders"] button[data-row]')
  const ids = async () => (await rows().evaluateAll((all) => all.map((one) => one.getAttribute('data-id'))))
  check('Thesis opens on Writing\'s own list, holding only its two pages', (await ids()).sort().join() === [page, pages[0]].sort().join(), JSON.stringify(await ids()))
  check('the group shows there as it does in Writing', (await h.locator('[data-page="folders"] [data-group-block]').count()) >= 1)
  // A group of notes counts notes and offers a new one: in Writing it said “2 questions” and “New question in group” (22 Dec).
  const holdsSaid = await h.evaluate(() => {
    const block = [...document.querySelectorAll('[data-page="folders"] [data-group-block]')].find((one) => one.getClientRects().length)
    return block?.innerText.replace(/\s+/g, ' ').match(/Deep dives (\d+ [a-z]+)/)?.[1] ?? null
  })
  await h.locator('[data-page="folders"] [data-group-block]').first().getByText('Deep dives').first().click({ button: 'right' }); await wait(400)
  const groupLines = await h.$$eval('[role="menu"] [role="menuitem"]', (all) => all.map((one) => one.textContent.replace(/\s+/g, ' ').trim()))
  await h.keyboard.press('Escape'); await wait(300)
  check('a group in Writing counts its notes and offers a new note', holdsSaid === '2 notes' && groupLines.includes('New note in group') && !groupLines.some((one) => /question/i.test(one)), `“${holdsSaid}”, menu: ${groupLines.join(' | ')}`)
  check('no list of its own is left behind', (await h.locator('[data-folder-item]').count()) === 0)
  check('its name is the title over the list', ((await h.locator('[data-folder-title]').textContent()) ?? '').trim() === 'Thesis', await h.locator('[data-folder-title]').textContent())
  check('one row lit in the sidebar', (await h.evaluate(() => document.querySelectorAll('aside [data-side-row][aria-current="page"]').length)) === 1)
  // Holding things, no sentence repeats it (21 Nov): its list's header counts them, as Writing's does.
  const counted = await h.evaluate(() => document.querySelector('[data-page="folders"] [data-list-count]')?.getAttribute('data-list-count') ?? '')
  check('what it holds is counted in its list\'s header, with no sentence saying it again', counted === '2' && (await h.locator('[data-folder-fact]').count()) === 0, `count ${counted}, fact lines ${await h.locator('[data-folder-fact]').count()}`)
  check('its sidebar row is marked as the page you are on', (await h.locator(`[data-side-folder="${thesis.id}"]`).getAttribute('aria-current')) === 'page')
  // Pressed and left, its count stands at the row's end as the next folder's does: it stayed in the middle of the row, the
  // room of buttons no longer shown kept beside it (22 Dec).
  await h.mouse.move(900, 640); await wait(400)
  const ends = await h.evaluate((id) => {
    const end = (row) => { const one = [...(row?.querySelectorAll('.tabular-nums, [data-count]') ?? [])].at(-1); return one ? Math.round(row.getBoundingClientRect().right - one.getBoundingClientRect().right) : null }
    const rows = [...document.querySelectorAll('aside [data-side-folder]')]
    return { focused: document.activeElement?.closest('[data-side-folder]')?.dataset.sideFolder === id, own: end(rows.find((one) => one.dataset.sideFolder === id)), others: rows.filter((one) => one.dataset.sideFolder !== id && one.getClientRects().length).map(end).filter((one) => one !== null) }
  }, thesis.id)
  check('pressed and left, its sidebar row\'s count stands at the row\'s end', ends.own !== null && ends.others.length > 0 && Math.abs(ends.own - ends.others[0]) <= 1, JSON.stringify(ends))
  await shot('folder-page')
  // Its row's “Move to…” takes a page out of the folder, to Writing's top, the folder picker's first choice; Undo puts it
  // back. No “Take out of Thesis” line any more (the owner, 20 Dec: "why the heck does an obsidian user need this...?").
  await menu(h.locator(`[data-page="folders"] button[data-row][data-id="${page}"]`), /^Move to…/)
  await h.locator('[data-folder-top]').first().click({ timeout: 4000 }).catch(() => {}); await wait(500)
  check('"Move to…" › "Writing, at the top" on its row takes it off this page', await until(async () => !(await c.v('folders:of', 'captures'))[page] && !(await ids()).includes(page)), JSON.stringify(await ids()))
  await h.keyboard.press('Meta+z')
  check('⌘Z puts it back on the folder\'s page', await until(async () => (await ids()).includes(page)), JSON.stringify(await ids()))
  // An everyday user right-clicks one page in the folder's group, then ⌘-clicks both and right-clicks the same page again:
  // the same menu (the owner, 12 Dec: "why the inconsistency"), every line that acts on both in the same order, said
  // with the count; only the one page's own lines (open it, its link) are left out.
  {
    const menuRows = () => h.$$eval('[role="menu"] [role="menuitem"]', (all) => all.map((one) => one.textContent.replace(/\s+/g, ' ').trim()))
    const pageRow = h.locator(`[data-page="folders"] button[data-row][data-id="${page}"]`)
    await pageRow.click({ button: 'right' }); await wait(400)
    const one = await menuRows()
    await h.keyboard.press('Escape'); await wait(300)
    for (const id of [page, pages[0]]) await h.locator(`[data-page="folders"] button[data-row][data-id="${id}"]`).click({ modifiers: ['Meta'] })
    await wait(400)
    // Picked, the two rows read as one quiet fill, as in Finder (the owner, 18 Dec: seven olive boxes, each with its own
    // yellow outline, 4px apart): no outline or ring on a picked row, and two picked rows side by side touch, the fill
    // carried over the gap between them.
    const picked = await h.$$eval('[data-page="folders"] [data-row][data-picked]', (all) => all.map((one) => {
      const style = getComputedStyle(one)
      const box = one.getBoundingClientRect()
      const drop = /(-?[\d.]+)px (-?[\d.]+)px/.exec(style.boxShadow.replace(/rgba?\([^)]*\)|color\([^)]*\)/g, ''))
      return { top: box.top, bottom: box.bottom, ring: /inset/.test(style.boxShadow) || parseFloat(style.outlineWidth) > 0 && style.outlineStyle !== 'none', drop: drop ? parseFloat(drop[2]) : 0 }
    }))
    const sorted = picked.sort((a, b) => a.top - b.top)
    const gaps = sorted.slice(1).map((row, at) => ({ gap: row.top - sorted[at].bottom, filled: sorted[at].drop }))
    check('two picked rows show no outline or ring, and where they sit side by side the gap between them is filled',
      picked.length === 2 && !picked.some((one) => one.ring) && gaps.every(({ gap, filled }) => gap > 8 || gap <= filled + 0.5), JSON.stringify({ picked, gaps }))
    await pageRow.click({ button: 'right' }); await wait(400)
    const both = await menuRows()
    // Every line of the menu sits in a group (the owner, 18 Dec: "Clear the selection" and the Bin stood loose under the
    // "Keep" group, out of line with its rows), all starting at one left edge; Esc drawn as a key, not spread out.
    const shape = await h.evaluate(() => {
      const menu = document.querySelector('[role="menu"]')
      const items = [...(menu?.querySelectorAll(':scope [role="menuitem"]') ?? [])].filter((one) => one.closest('[role="menu"]') === menu)
      const lefts = [...new Set(items.map((one) => Math.round(one.getBoundingClientRect().left)))]
      const esc = [...(menu?.querySelectorAll('[data-slot$="menu-shortcut"]') ?? [])].find((one) => /esc/i.test(one.textContent ?? ''))
      return { loose: items.filter((one) => !one.closest('[data-island-body]')).map((one) => one.textContent?.trim()), lefts, esc: esc ? { text: esc.textContent, spacing: getComputedStyle(esc).letterSpacing } : null }
    })
    check('every line of the two-picked menu is in a group, at one left edge', shape.loose.length === 0 && shape.lefts.length === 1, JSON.stringify(shape))
    check('"Clear the selection" shows its key as Esc, not spread out', !!shape.esc && shape.esc.text === 'Esc' && (shape.esc.spacing === 'normal' || parseFloat(shape.esc.spacing) <= 0.5), JSON.stringify(shape.esc))
    await h.keyboard.press('Escape'); await wait(400)
    // A row's menu has the everyday lines only (the owner, 20 Dec); with several picked, Archive too, a bulk tidy.
    const shared = [[/^(Add|Remove) (2 )?(to|from) Favorites/, 'favorites'], [/^Duplicate/, 'duplicate'], [/^Move (2 )?to…/, 'folder'],
      [/^Remove from group/, 'leave-group'], [/^Ungroup/, 'ungroup']]
    const lines = (rows) => rows.flatMap((row) => shared.filter(([test]) => test.test(row)).map(([, name]) => name))
    const counted = both.some((row) => /^Duplicate 2/.test(row)) && both.some((row) => /^Archive 2/.test(row)) && !one.some((row) => /^Archive/.test(row))
    const rare = [...one, ...both].filter((row) => /^(Kind|Lock|Unlock|Make (it|2) (not )?private|Take out of|Hide until|Copy (its )?web links|Export)/.test(row))
    check('a page in a group: two picked and right-clicked give the same everyday lines as one page\'s, in the same order, with the count, Archive only for the two, and none of the rare lines',
      counted && !rare.length && lines(one).length === shared.length && JSON.stringify(lines(both)) === JSON.stringify(lines(one)), JSON.stringify({ one: lines(one), both: lines(both), counted, rare, rows: both }))
  }
  // A row opens its page beside the list, as Writing does; ↓ goes on to the next of the folder's.
  const first = (await ids())[0]
  await rows().first().click()
  await wait(1200)
  // As Writing: its place chip names the folder and the stepper counts the folder's pages alone.
  const bar = async () => (await h.locator('[data-page="folders"]').textContent()) ?? ''
  check('a row opens its page there, its place chip naming the folder, 1 / 2 of the folder\'s pages', ((await h.locator('[data-page="folders"] [data-place-chip]').textContent()) ?? '').includes('Thesis') && /1 \/ 2/.test(await bar()) && (await h.locator('[data-page="folders"] .ProseMirror').count()) >= 1, (await h.locator('[data-page="folders"] [data-place-chip]').textContent().catch(() => 'no chip')) ?? '')
  await shot('folder-page-open')
  await h.locator('[data-page="folders"] button[aria-label="Next"]').first().click()
  await wait(900)
  check('↓ (Next) moves to the folder\'s next page', /2 \/ 2/.test(await bar()))
  // Beside the sidebar's tree a page open takes the whole page: no second list of the same notes stands beside it, on
  // Writing and on a folder alike (the owner, 11 Dec: "why is there a second side bar to begin with").
  await c.go('articles')
  // A page kept in no folder, so it opens at Writing's top (one kept in Thesis would open on Thesis' own page).
  const filedAll = await c.v('folders:of', 'captures')
  let loose = (await c.writing()).find((one) => !filedAll[one.id])?.id
  // A book whose every note in Writing is kept in a folder (the owner's: its one loose page is archived, so it shows
  // only in Archive): one new note is made at Writing's top, as "New note" makes it (first-week.mjs does the same).
  if (!loose) {
    loose = await c.v('article:new')
    console.log('no loose note in Writing: made one:', loose)
    await c.go('articles')
  }
  await (await reveal(`[data-page="articles"] button[data-row][data-id="${loose}"]`)).click()
  await wait(1200)
  // In no folder, its chip and its details name Writing, with its mark: the chip was a bare “⌄” and the details said “In a
  // folder” (22 Dec, the action pictures).
  const stands = await h.evaluate(() => { const at = [...document.querySelectorAll('[data-place-chip]')].find((one) => one.getClientRects().length); return { chip: at?.querySelector('[data-place-name]')?.textContent ?? null, details: document.querySelector('[data-where-now]')?.textContent ?? null } })
  check('a note in no folder says it is in Writing, on its chip and in its details', stands.chip === 'Writing' && (stands.details === null || /In Writing/.test(stands.details)) && !/In a folder/.test(stands.details ?? ''), JSON.stringify(stands))
  await shot('writing-open')
  const listBeside = () => h.evaluate(() => [...document.querySelectorAll('button[data-row]')].filter((one) => { const r = one.getBoundingClientRect(); const top = r.width > 0 && r.bottom > 0 && r.top < innerHeight ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null; return !one.closest('aside') && !!top && one.contains(top) }).length)
  check('with a page open beside the tree, Writing draws no second list beside it', (await listBeside()) === 0, `${await listBeside()}`)
  await h.locator(`[data-side-folder="${thesis.id}"]`).click({ modifiers: ['Meta'] })
  await wait(1200)
  // No swallowed failure: if the folder's row is not there to press, the run says so instead of reading an empty page.
  await h.locator(`[data-page="folders"] button[data-row][data-id="${pages[0]}"]`).click({ timeout: 8000 })
  await wait(1200)
  await shot('folder-page-open')
  check('with a page open on a folder too, no second list stands beside it', (await listBeside()) === 0, `${await listBeside()}`)
  // Back (⌘[) to the folder's list, as from Writing's open page.
  await h.keyboard.press('Meta+[')
  await wait(900)
  check('Back returns to the folder\'s list', (await rows().count()) === 2, `${await rows().count()}`)
  await c.v('folders:file', [{ type: 'capture', id: page }], null)
  await c.v('folders:file', [{ type: 'capture', id: pages[0] }], null)
  check('the empty folder says how things get in, in one line', await until(async () => /Drag a note onto Thesis/.test((await h.locator('[data-folder-fact]').textContent()) ?? '')))
  // Its front: nothing until asked; the head pointed at, "Add a cover" and "Add words" as quiet icons among its actions
  // (never chips over or under the path); words typed are kept as it is left.
  check('its front is empty to start', (await h.locator('[data-folder-words]').count()) === 0 && (await h.locator('[data-folder-cover]').count()) === 0)
  const shown = (sel) => h.evaluate((s) => Number(getComputedStyle(document.querySelector(s)).opacity) > 0.9, sel)
  const hiddenFirst = !(await shown('[data-folder-cover-add]')) && !(await shown('[data-folder-words-add]'))
  await h.locator('[data-folder-path]').hover()
  await wait(300)
  check('pointed at, the head offers a cover and words among its actions, on the path\'s own line', hiddenFirst && (await shown('[data-folder-cover-add]')) && (await shown('[data-folder-words-add]')) && (await h.evaluate(() => !!document.querySelector('[data-folder-actions] [data-folder-cover-add]') && !!document.querySelector('[data-folder-actions] [data-folder-words-add]'))))
  await h.locator('[data-folder-words-add]').click()
  await wait(500)
  const focused = await h.evaluate(() => !!document.activeElement?.closest('[data-folder-words]'))
  check('"Add words" puts the caret in the words', focused)
  if (!focused) await h.locator('[data-folder-words] .ProseMirror').click()
  // Opened by mistake and left empty (the user, 22 Nov: "how do I get out of this"): Esc and it is gone, nothing kept.
  const errorsBefore = c.errors.length
  await h.keyboard.press('Escape'); await h.keyboard.press('Escape'); await wait(500)
  check('"Add words" left empty: Esc and the field goes, nothing kept, no Vim chip under it', (await h.locator('[data-folder-words]').count()) === 0 && !(await c.v('folders')).find((one) => one.id === thesis.id)?.front)
  // …and the page goes on whole: leaving the words threw React's "Maximum update depth exceeded" (#185) on every run
  // since r13, the sandbox's and the owner's alike, from the editor's own state store. Under +dev the message names the
  // component in the loop.
  await wait(500)
  const loop = c.errors.slice(errorsBefore).filter((one) => /#185|Maximum update depth/.test(one))
  check('…and leaving them throws nothing: no update loop on the page', !loop.length, loop.map((one) => one.slice(0, 600)).join(' | '))
  await h.locator('[data-folder-head], [data-folder-actions]').first().hover(); await wait(300)
  await h.locator('[data-folder-words-add]').click(); await wait(500)
  if (!(await h.evaluate(() => !!document.activeElement?.closest('[data-folder-words]')))) await h.locator('[data-folder-words] .ProseMirror').click()
  // Written fast and long: React stops the window once more than 50 of its instant redraws come in a row while other
  // work waits (#185). Each key once drew the picture bar again at once (the caret's place was in what it watched), so
  // a sentence of 53 keys threw; twice that many keep this step well past the limit.
  await h.keyboard.type('Chapters for the thesis, and where the reading lives. Each chapter keeps its sources in a folder of its own below.')
  check('…its words written without a word count or a Vim mode chip under them', (await h.locator('[data-folder-words] [data-vim-status], [data-folder-words] .mf-word-count').count()) === 0)
  // The update loop was printed after the Esc step's check, so after it had waited 500 ms: by then the field had gone
  // (its fold takes 220 ms). Opened again and written in is the other moment it can come from: read here too.
  await wait(500)
  const loopAfter = c.errors.slice(errorsBefore).filter((one) => /#185|Maximum update depth/.test(one))
  check('…and opening them again and writing throws nothing either', !loopAfter.length, loopAfter.map((one) => one.slice(0, 3000)).join(' | '))
  await shot('folder-front')
  // Left: the words go with the folder.
  await c.go('articles')
  check('the words are kept with the folder', await until(async () => /Chapters for the thesis/.test((await c.v('folders')).find((one) => one.id === thesis.id)?.front ?? '')))
  // Written in again, left, and taken back with ⌘Z: the page shows the words as they were, and leaving it does not write
  // the ones taken back in again (the second hunt, 22 Dec: it went on showing them, and saved them as it was left).
  const frontOf = async () => (await c.v('folders')).find((one) => one.id === thesis.id)?.front ?? ''
  await h.keyboard.press('Meta+['); await wait(900)
  await h.locator('[data-folder-words] .ProseMirror').first().click(); await h.keyboard.press('Meta+ArrowDown')
  await h.keyboard.type(' Taken back.')
  await h.keyboard.press('Escape'); await h.keyboard.press('Escape')
  const added = await until(async () => /Taken back/.test(await frontOf()))
  await h.keyboard.press('Meta+z')
  const undone = await until(async () => !/Taken back/.test(await frontOf()))
  const says = await until(async () => !/Taken back/.test((await h.locator('[data-folder-words]').first().textContent()) ?? ''))
  await c.go('articles'); await wait(600)
  check('a folder’s words changed, then ⌘Z: the page shows them as they were, and leaving it keeps them so', added && undone && says && /Chapters for the thesis/.test(await frontOf()) && !/Taken back/.test(await frontOf()), JSON.stringify({ added, undone, says, front: (await frontOf()).slice(-160) }))
  // Come back to later and pressed again: the first words it was given go, field and all, and stay gone. The field on its
  // way out held the folder as it had been, and wrote them back in (24 Dec).
  await h.keyboard.press('Meta+['); await wait(900)
  await h.keyboard.press('Meta+z')
  const emptied = await until(async () => !(await frontOf()))
  const fieldGone = await until(async () => !(await h.locator('[data-folder-words]').count()))
  await c.go('articles'); await wait(600)
  check('…and ⌘Z on a later visit takes its first words back for good: the field goes, and nothing writes them in again', emptied && fieldGone && !(await frontOf()), JSON.stringify({ emptied, fieldGone, front: (await frontOf()).slice(-160) }))

  // A picture alone is words enough for a folder: read as nothing for having no letters, it was thrown away on leaving (24 Dec).
  await h.keyboard.press('Meta+['); await wait(900)
  await h.locator('[data-folder-head], [data-folder-actions]').first().hover(); await wait(300)
  await h.locator('[data-folder-words-add]').click(); await wait(500)
  if (!(await h.evaluate(() => !!document.activeElement?.closest('[data-folder-words]')))) await h.locator('[data-folder-words] .ProseMirror').click()
  await paste(h, { files: [{ name: 'Screenshot.jpg', type: 'image/jpeg', bytes: [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))] }] }); await wait(1500)
  await c.go('articles'); await wait(600)
  check('a folder’s words that are only a picture are kept with it', /"type":"image"/.test(await frontOf()), (await frontOf()).slice(0, 160))

  // The sidebar's tree, Notion's way: pointed at, a folder's icon gives way to its fold, "…" and "+" at its right.
  await c.v('folders:file', [{ type: 'capture', id: page }], thesis.id)
  const fRow = h.locator(`[data-side-folder="${thesis.id}"]`)
  await fRow.hover()
  await wait(250)
  // Asked again until they stand (r12 and r15 +owner missed them once, read 250 ms after the pointer came, at load 12-20).
  const shownOnPoint = async () => (await h.locator(`aside [data-folder-fold="${thesis.id}"]`).isVisible()) && (await h.locator(`aside [data-folder-more="${thesis.id}"]`).isVisible()) && (await h.locator(`aside [data-folder-add="${thesis.id}"]`).isVisible())
  check('pointed at, a folder row shows its fold, "…" and "+"', await until(shownOnPoint), JSON.stringify(await h.evaluate((id) => ({ hovered: !!document.querySelector(`aside [data-side-folder="${id}"]:hover`), row: !!document.querySelector(`aside [data-side-folder="${id}"]`) }), thesis.id)))
  // The owner, 8 Dec ("like obsidian, clicking a folder should be the collapse"): a plain press on a folder in the
  // sidebar's tree folds it open or shut and opens nothing in the window; its page is ⌘-click, or "Show as a list".
  const inTree = h.locator(`aside [data-side-folders-section] [data-side-thing="${page}"]`)
  const pageOn = () => h.evaluate(() => document.querySelector('[data-page]')?.getAttribute('data-page') ?? '')
  const pageWas = await pageOn()
  // A note open in it unfolds it as it comes to the front: start from shut.
  if ((await fRow.getAttribute('aria-expanded')) === 'true') { await fRow.click(); await wait(500) }
  await fRow.click()
  check('a plain press on a folder unfolds it in the tree', await until(async () => (await inTree.count()) === 1))
  check('and opens nothing in the window', (await pageOn()) === pageWas && (await fRow.getAttribute('aria-current')) !== 'page', `${pageWas} -> ${await pageOn()}`)
  await fRow.click()
  check('pressed again it folds shut', await until(async () => (await inTree.count()) === 0))
  await fRow.click({ button: 'right' })
  await wait(300)
  check('its menu offers "Show as a list" for the whole-pane list', (await h.getByRole('menuitem', { name: 'Show as a list' }).count()) === 1)
  // Its icon is chosen in the menu a goal's is: an icon stays to be seen, ↵ on an emoji found by its name is the last word.
  await h.getByRole('menuitem', { name: 'Change icon…' }).click()
  await until(async () => !!(await iconMenu(h)))
  await h.locator('[data-icon-menu] [data-icon-choice="rocket"]').click()
  const wears = await until(async () => (await fRow.locator('svg.lucide-rocket').count()) > 0)
  const look = await iconMenu(h)
  await shot('icon-folder')
  await h.locator('[data-icon-menu]').getByRole('button', { name: 'Emoji', exact: true }).click(); await wait(300)
  await shot('icon-folder-emoji')
  await h.keyboard.type('open book', { delay: 20 }); await h.keyboard.press('Enter')
  const book = await until(async () => (await fRow.textContent()).includes('📖') && !(await iconMenu(h)))
  check('“Change icon…” opens the icon menu a goal has, and an icon or an emoji picked there is on the folder at once', wears && look?.said === 'Its icon | Icons | Emoji | Your own | Its colour' && look.on === 'rocket' && book, JSON.stringify({ wears, look, book }))
  await h.locator(`aside [data-folder-fold="${thesis.id}"]`).click()
  await wait(700)
  check('unfolded, it shows what it holds under it', await until(async () => (await inTree.count()) === 1))
  await shot('sidebar-tree')
  await inTree.click()
  await wait(900)
  const lights = await h.evaluate(() => [...document.querySelectorAll('aside [data-side-row][aria-current="page"]:not([inert] *)')].map((one) => `${one.closest('[data-side-section]')?.getAttribute('data-side-section')}: ${one.getAttribute('title') ?? one.textContent.trim().slice(0, 30)}`))
  check('a page there opens, lit in the tree, the one light', (await inTree.getAttribute('aria-current')) === 'page' && lights.length === 1, JSON.stringify(lights))
  // "+": a page made inside it, filed there and opened.
  const before2 = Object.values(await c.v('folders:of', 'captures')).filter((one) => one === thesis.id).length
  await fRow.hover()
  await wait(200)
  // Every frame from the press: a note the list has not heard of yet said “Not in this list · Show it” at its head.
  await h.evaluate(() => { window.__lost = 0; const until = performance.now() + 2500; const look = () => { if (document.querySelector('[data-not-listed]')?.checkVisibility()) window.__lost++; if (performance.now() < until) requestAnimationFrame(look) }; look() })
  await h.locator(`aside [data-folder-add="${thesis.id}"]`).click()
  check('"+" makes a page inside it and opens it', await until(async () => Object.values(await c.v('folders:of', 'captures')).filter((one) => one === thesis.id).length === before2 + 1))
  await wait(1200)
  check('…and at no moment says the new page is not in the list', await h.evaluate(() => window.__lost) === 0, `${await h.evaluate(() => window.__lost)} frames`)
  // The same from its right-click menu, where a first-timer looks for it: "+" shows only under the pointer (the owner,
  // 14 Dec: "so i cant create a new page from here?").
  const hadNotes = Object.entries(await c.v('folders:of', 'captures')).filter(([, folder]) => folder === thesis.id).map(([id]) => id)
  // Diagnostic, not a check (18 Dec, rounds 15 and 16: the keys ended on the folder's row): every move of the keys from
  // the menu's line to a second after, with whether it shows as reached by keys and where it was moved from.
  const watchKeys = () => h.evaluate(() => {
    const t0 = performance.now(); const moves = (window.__keys = [])
    const on = (event) => { if (performance.now() - t0 > 2500) return document.removeEventListener('focusin', on, true); moves.push({ ms: Math.round(performance.now() - t0), to: event.target?.outerHTML?.slice(0, 70), visible: event.target?.matches?.(':focus-visible'), from: new Error().stack.split('\n').slice(2, 7).map((one) => one.trim().slice(0, 90)) }) }
    document.addEventListener('focusin', on, true)
  })
  const keysMoved = async (what) => console.log(`keys after ${what}:`, JSON.stringify(await h.evaluate(() => window.__keys ?? [])))
  await watchKeys()
  await menu(fRow, 'New note inside')
  check('its menu’s “New note inside” makes a page inside it too', await until(async () => Object.values(await c.v('folders:of', 'captures')).filter((one) => one === thesis.id).length === before2 + 2))
  await wait(600)
  // …with the caret in it, so what is typed next lands in the new note: the menu held the keys as the note came and gave
  // them to the folder's row as it closed (one-note, 18 Dec), as it did a new board's first card.
  {
    const made = Object.entries(await c.v('folders:of', 'captures')).find(([id, folder]) => folder === thesis.id && !hadNotes.includes(id))?.[0]
    const keys = await h.evaluate(() => { const at = document.activeElement; return { editable: !!at && (at.isContentEditable || at.matches('input, textarea')), aside: !!at?.closest('aside'), at: at?.outerHTML.slice(0, 80) } })
    await h.keyboard.type('Typed straight in', { delay: 20 }); await wait(1500)
    const got = made ? await h.evaluate((one) => window.api.captures.get(one), made) : null
    await keysMoved('“New note inside”')
    check('…the caret in the new note: the words typed next are in it', keys.editable && !keys.aside && JSON.stringify(got ?? {}).includes('Typed straight in'), JSON.stringify({ made, keys, label: got?.label }))
  }
  // An everyday user wants a board, not a page then a switch (the owner, 18 Dec: "create a kanban note directly"):
  // “New board inside” makes one in the folder, open as a board with the caret in a new card under “To do”; the card
  // typed lands there, the row in the tree wears the board's sign, and ⌥⌘B back to a page gives the page sign back.
  const inThesis = async () => Object.entries(await c.v('folders:of', 'captures')).filter(([, folder]) => folder === thesis.id).map(([id]) => id)
  const hadPages = await inThesis()
  await watchKeys()
  await menu(fRow, 'New board inside')
  const boardId = await until(async () => (await inThesis()).find((id) => !hadPages.includes(id)))
  check('“New board inside” makes a note inside it', !!boardId)
  await wait(800); await keysMoved('“New board inside”')
  check('it opens as a board, three columns, the caret in a new card under “To do”', await until(() => h.evaluate(() => {
    const lanes = [...document.querySelectorAll('[data-board] [data-lane-name]')].map((one) => one.textContent.trim())
    const typing = document.activeElement?.closest('[data-add-card-line]')
    return lanes.join('|') === 'To do|Doing|Done' && !!typing && typing.closest('[data-lane]')?.querySelector('[data-lane-name]')?.textContent.trim() === 'To do'
  })), await h.evaluate(() => `${[...document.querySelectorAll('[data-board] [data-lane-name]')].map((one) => one.textContent.trim())} focus in ${document.activeElement?.outerHTML.slice(0, 80)}`))
  await h.keyboard.type('Draft the reading list')
  await h.keyboard.press('Enter')
  await wait(300)
  await h.keyboard.press('Escape')
  await wait(400)
  check('the card typed stands under “To do”', await until(() => h.evaluate(() => [...document.querySelectorAll('[data-board] [data-lane]')].find((lane) => lane.querySelector('[data-lane-name]')?.textContent.trim() === 'To do')?.querySelector('[data-board-card]')?.textContent.includes('Draft the reading list') ?? false)))
  // A line of theirs under “Done” is on no card: the list says so at its foot, and a press shows it in the note.
  await h.keyboard.press('Meta+Alt+KeyB'); await wait(700)
  await h.locator('[data-pane]:visible .ProseMirror h2, [data-pane]:visible .ProseMirror h3', { hasText: 'Done' }).last().click()
  await h.keyboard.press('End'); await h.keyboard.press('Enter'); await h.keyboard.type('Only the finished ones, by month', { delay: 15 }); await wait(700)
  await h.keyboard.press('Meta+Alt+KeyB'); await wait(700)
  const others = await h.evaluate(() => [...document.querySelectorAll('[data-board] [data-lane]')].map((lane) => `${lane.querySelector('[data-lane-name]')?.textContent.trim()}: ${lane.querySelector('[data-in-note]')?.textContent.trim() ?? ''}`.trim()))
  await h.locator('[data-board] [data-in-note]').first().click().catch(() => {}); await wait(900)
  const shownThere = await h.evaluate(() => ({ board: !!document.querySelector('[data-board]'), on: getSelection().anchorNode?.parentElement?.closest('p')?.textContent ?? '' }))
  check('a board says what in the note is on no card, and a press goes to it in the note', others.join(' | ') === 'To do: | Doing: | Done: 1 other thing in the note' && !shownThere.board && shownThere.on === 'Only the finished ones, by month', JSON.stringify({ others, shownThere }))
  await h.keyboard.press('Meta+Alt+KeyB'); await wait(700)
  const boardRow = h.locator(`aside [data-side-thing="${boardId}"]`)
  if (!(await boardRow.count())) { await fRow.hover(); await h.locator(`aside [data-folder-fold="${thesis.id}"]`).click(); await wait(600) }
  check('its row in the tree wears the board sign', await until(async () => (await boardRow.locator('svg.lucide-square-kanban').count()) === 1))
  await shot('new-board')
  await h.keyboard.press('Meta+Alt+KeyB')
  check('turned back to a plain note, the row wears the note’s sign again', await until(async () => (await boardRow.locator('svg.lucide-square-kanban').count()) === 0 && (await boardRow.locator('[data-icon]').count()) === 1))
  await wait(400)
  // What makes a note a board is the app's own mark, not one of the person's properties.
  const own = await h.evaluate(() => [...document.querySelectorAll('[data-pane]')].filter((one) => one.checkVisibility()).map((one) => one.innerText).join(' '))
  check('…and its page names no “Kanban-plugin” among its properties', !/kanban-plugin/i.test(own) && !!own.trim(), own.slice(0, 200))
  // Its menu, grouped as Notion's, with when it was last changed at its foot.
  await fRow.click({ button: 'right' })
  await wait(300)
  const lines = await h.locator('[data-slot="context-menu-content"]').first().textContent()
  check('its menu ends with when it was last changed', /Edited (just now|\d+\w+ ago)/.test(lines ?? ''), lines?.slice(-60))
  await h.keyboard.press('Escape')
  await wait(200)
  await fRow.hover()
  await h.locator(`aside [data-folder-fold="${thesis.id}"]`).click()
  await wait(400)

  // F2 on a folder's row renames it in place; Enter keeps the name, ⌘Z takes it back. In a book of more than 12
  // folders (the owner's) the newest stand behind "Show all": a person shows them first.
  const more = h.locator('aside [data-folders-more]').first()
  if (!(await h.locator(`[data-side-folder="${reading.id}"]`).count()) && await more.count()) { await more.click(); await wait(400) }
  await h.locator(`[data-side-folder="${reading.id}"]`).focus()
  await h.keyboard.press('F2')
  await wait(300)
  check('F2 opens its name for typing', await h.locator(`input[data-folder-name="${reading.id}"]`).isVisible())
  await h.keyboard.press('Meta+a')
  await h.keyboard.type('To read')
  await h.keyboard.press('Enter')
  check('the new name is kept', await until(async () => (await c.v('folders')).find((one) => one.id === reading.id)?.name === 'To read'))

  // Carried by its row above Thesis: the order is saved, one line drawn, ⌘Z puts it back.
  const order = async () => (await c.v('folders')).filter((one) => !one.parent).map((one) => one.id)
  const was = await order()
  const from = await h.locator(`[data-side-folder="${reading.id}"]`).boundingBox()
  const to = await h.locator(`[data-side-folder="${thesis.id}"]`).boundingBox()
  await h.mouse.move(from.x + 30, from.y + from.height / 2)
  await h.mouse.down()
  for (let i = 1; i <= 12; i++) await (h.mouse.move(from.x + 30, from.y + from.height / 2 + ((to.y + 3) - (from.y + from.height / 2)) * (i / 12)), wait(30))
  await wait(250)
  if (shots) await h.screenshot({ path: `${shots}/folder-drag.png` })
  await h.mouse.up()
  await wait(400)
  console.log('after the drop:', await h.evaluate(() => [...document.documentElement.attributes].map((one) => one.name).filter((one) => /drag|carry/.test(one)).join(' ') || 'nothing carried'))
  const now = await until(async () => { const one = await order(); return one.indexOf(reading.id) < one.indexOf(thesis.id) ? one : null })
  check('dragged above Thesis, it stays there', !!now, JSON.stringify((await order()).slice(-3)))
  await h.keyboard.press('Meta+z')
  check('⌘Z puts the order back', await until(async () => (await order()).join() === was.join()))
  const drawn = () => h.evaluate(([a, b]) => { const all = [...document.querySelectorAll('[data-side-folder]')].map((one) => one.getAttribute('data-side-folder')); return all.indexOf(a) < all.indexOf(b) }, [thesis.id, reading.id])
  check('and the sidebar draws it back in its place', await until(drawn))

  // The picker's order and shape: the folder kept in most and most lately first; about seven rows, the rest under
  // the lists' fade; a folder inside another with its way there, faint, before its name.
  // A book with a dozen folders, as a person's has: the fresh test book has too few for the list to scroll at all.
  for (let n = (await c.v('folders')).length; n < 12; n++) await c.v('folders:make', `Shelf ${n + 1}`)
  // The folder inside another that the picker is searched for below ("renai"): the sandbox has History › Renaissance, a
  // person's own book (the owner's) may not, and the search then found nothing to wait for.
  {
    const shelf = await c.v('folders')
    const idOf = (made) => (typeof made === 'string' ? made : made.id)
    const history = shelf.find((one) => one.name === 'History' && !one.parent && !one.archived)?.id ?? idOf(await c.v('folders:make', 'History', null, 'writing'))
    if (!(await c.v('folders')).some((one) => one.name === 'Renaissance' && one.parent === history)) await c.v('folders:make', 'Renaissance', history, 'writing')
  }
  await c.go('articles')
  // The third loose row is asked for: a book like the owner's, its notes all in folders, has one (made above).
  for (let n = await h.locator('[data-page="articles"] button[data-row]').count(); n < 3; n++) await c.v('article:new')
  await h.locator('[data-page="articles"] button[data-row]').nth(2).waitFor()
  await menu(h.locator('[data-page="articles"] button[data-row]').nth(2), /^Move to…/)
  // Before typing: “Used lately” leads with the folder something was last kept in, and “All folders” is a tree, a folder
  // inside another hung under it with a fold chevron that folds it away and back without picking anything.
  const recentIds = await h.locator('[data-folder-recent]').evaluateAll((all) => all.map((one) => one.getAttribute('data-folder-recent')))
  const lately = (await c.v('folders')).filter((one) => one.lastUsed && !one.archived).sort((a, b) => b.lastUsed.localeCompare(a.lastUsed))
  check('before typing, “Used lately” leads with the folder last kept in, at most three', recentIds.length >= 1 && recentIds.length <= 3 && recentIds[0] === lately[0]?.id, JSON.stringify({ recentIds, lately: lately.slice(0, 3).map((one) => `${one.name} ${one.lastUsed}`) }))
  {
    const shelf = await c.v('folders')
    const history = shelf.find((one) => one.name === 'History' && !one.parent && !one.archived)
    const renaissance = shelf.find((one) => one.name === 'Renaissance' && one.parent === history?.id)
    const under = () => h.evaluate(([parent, kid]) => {
      const row = document.querySelector(`[data-folder-picker] [data-folder-pick="${kid}"]`)
      const host = document.querySelector(`[data-folder-picker] [data-folder-pick="${parent}"]`)?.parentElement
      return { shown: !!row, under: !!row && !!host?.contains(row) && !!row.closest('[data-branches]') }
    }, [history?.id, renaissance?.id])
    const was = await under()
    await h.locator(`[data-folder-picker] [data-pick-fold="${history?.id}"]`).click().catch(() => {}); await wait(300)
    const folded = await under()
    const still = await h.locator('[data-folder-picker]').isVisible()
    await h.locator(`[data-folder-picker] [data-pick-fold="${history?.id}"]`).click().catch(() => {}); await wait(300)
    const back = await under()
    check('“All folders” hangs Renaissance under History on a line, and History\'s chevron folds it away and back, the picker still open',
      was.under && !folded.shown && still && back.under, JSON.stringify({ was, folded, still, back }))
  }
  const box = await h.locator('[data-folder-pick-list]').evaluate((one) => ({ shown: one.clientHeight, all: one.scrollHeight, row: one.querySelector('[data-folder-pick]')?.getBoundingClientRect().height ?? 0, fades: one.classList.contains('mf-more') }))
  check('a long picker scrolls under the lists\' fade, the rest of the folders below the first rows', box.fades && box.all > box.shown, JSON.stringify(box))
  if (shots) await c.both(`${shots}/picker-frecency`)
  await h.keyboard.type('renai')
  await wait(200)
  const crumb = await h.locator('[data-folder-pick]').first().evaluate((one) => ({ crumb: one.querySelector('[data-folder-crumb]')?.textContent ?? '', ink: getComputedStyle(one.querySelector('[data-folder-crumb]') ?? one).color, name: [...one.querySelectorAll('span')].at(-1)?.textContent }))
  check('a folder inside another shows its way there, faint, before its name', /History ›/.test(crumb.crumb) && crumb.name === 'Renaissance', JSON.stringify(crumb))
  if (shots) await c.both(`${shots}/picker-crumb`)
  await h.keyboard.press('Escape')
  await wait(300)

  // The tree's own drag: a page under Thesis carried onto Reading list goes into it; onto Writing's row, out of every
  // folder; ⌘Z puts it back. The app's one carry (split-drop.tsx), as a pin's.
  // Writing's own row takes what leaves a folder: no "Not in a folder" row anywhere (22 Nov).
  const folderOfPage = async () => (await c.v('folders:of', 'captures'))[page] ?? null
  await c.v('folders:file', [{ type: 'capture', id: page }], thesis.id)
  await fRow.hover()
  await h.locator(`aside [data-folder-fold="${thesis.id}"]`).click()
  await wait(700)
  // Reading list open too (it holds the page kept above), so the page is seen arriving in its rows.
  await h.locator(`[data-side-folder="${reading.id}"]`).hover()
  if ((await h.locator(`aside [data-folder-fold="${reading.id}"]`).getAttribute('aria-expanded')) !== 'true') await h.locator(`aside [data-folder-fold="${reading.id}"]`).click()
  await wait(700)
  await drag(h.locator(`aside [data-side-folders-section] [data-side-thing="${page}"]`), h.locator(`[data-side-folder="${reading.id}"]`), { id: page, from: thesis.id, to: reading.id })
  check('a page carried in the tree onto another folder goes into it', await until(async () => (await folderOfPage()) === reading.id), JSON.stringify(await folderOfPage()))
  check('its card was in the hand from the first moves to the folder, never coming and going on the rows between', seen.length === 14 && seen.slice(3).every((n) => n === 1), JSON.stringify(seen))
  // The owner, 16 Dec: "when you drop something. it first disappears, then i see the toast and beam indicating success and
  // then i see it pop in where i dropped it". Let go, the row is in the folder from the very next frame, out of the one it
  // left, and in no frame is it in neither, before the notice or after. In that one frame the card in the hand is seen
  // landing on the folder, the row's old place empty; the lists are drawn with the move in the next (25 Dec: all in one
  // frame held the window for up to 74 ms).
  {
    const frames = await h.evaluate(() => window.__landing ?? [])
    const after = frames.filter((one) => one.dropped)
    const at = (one) => (one ? `${one.into ? 'in Reading list' : 'not in Reading list'}, ${one.was ? 'still in Thesis' : 'out of Thesis'}${one.card ? ', its card landing' : ''}${one.emptied ? ', its old place empty' : ''}${one.toast ? ', notice up' : ''}` : 'no frame after the drop')
    check('let go, the page\'s card is landing in the first frame and the page is in Reading list\'s open rows, out of Thesis, by the second', inPlaceAtOnce(after), `${at(after[0])}; then ${at(after[1])}`)
    const lost = after.findIndex((one) => !one.into && !one.was)
    check('in no frame after the drop is the page in neither folder, before or after the notice', after.length > 0 && lost < 0, lost < 0 ? `${after.length} frames` : `frame ${lost + 1} of ${after.length}: ${at(after[lost])}; the notice first up at frame ${after.findIndex((one) => one.toast) + 1}`)
  }
  await drag(h.locator(`aside [data-side-folders-section] [data-side-thing="${page}"]`), unfiledRow)
  check('carried onto Writing\'s row, it leaves every folder', await until(async () => (await folderOfPage()) === null), JSON.stringify(await folderOfPage()))
  await h.keyboard.press('Meta+z')
  check('⌘Z puts it back in its folder', await until(async () => (await folderOfPage()) === reading.id), JSON.stringify(await folderOfPage()))
  // A gem carried onto a Writing folder goes there as the note it is: from Writing's Edited, where pages and gems are
  // listed together, onto Thesis in Writing's tree; ⌘Z puts it back in "Quotes to keep".
  await c.go('articles')
  await h.locator('[data-folder-kinds] [role="tab"]', { hasText: /^Edited/ }).first().click().catch(() => {}); await wait(700)
  const gemThere = await reveal(`[data-page="articles"] button[data-row][data-id="${gem}"]`)
  if (await gemThere.count()) {
    // In the middle of the list, never under its foot (the "Top" and "New" buttons stand there): on the owner's long
    // Edited the press started on whatever stood over the row and nothing was carried (round 13).
    await gemThere.first().evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => {}); await wait(400)
    const under = await gemThere.first().evaluate((row) => { const r = row.getBoundingClientRect(); const at = document.elementFromPoint(r.x + 30, r.y + r.height / 2); return row.contains(at) ? 'the row' : `${at?.tagName} ${at?.textContent?.slice(0, 30)}` })
    console.log('the gem\'s row under the press:', under)
    await drag(gemThere.first(), h.locator(`[data-side-folder="${thesis.id}"]`))
    check('a gem carried onto a Writing folder is kept there, as a note is', await until(async () => (await c.v('folders:of', 'captures'))[gem] === thesis.id), `${await said()} | ${(await c.v('folders:of', 'captures'))[gem]}`)
    await h.keyboard.press('Meta+z')
    check('⌘Z puts the gem back in its folder', await until(async () => (await c.v('folders:of', 'captures'))[gem] === quotes?.id), `${(await c.v('folders:of', 'captures'))[gem]}`)
  } else check('a gem carried onto a Writing folder is kept there, as a note is', false, 'the gem is not in Writing\'s Edited')
  await h.locator('[data-folder-kinds] [role="tab"]', { hasText: /^Notes/ }).first().click().catch(() => {}); await wait(600)

  // The owner, 16 Dec, of every drop ("it first disappears, then i see the toast ... and then i see it pop in"): an Inbox
  // note carried onto a folder in the sidebar, and a note carried onto Favorites, land at once: their card in the first
  // frame, they themselves by the second, and never missing from both places in between. Read every frame from the drop, as above.
  const landed = (frames, where, from) => {
    const after = frames.filter((one) => one.dropped)
    const at = (one) => (one ? `${one.into ? `in ${where}` : `not in ${where}`}${from ? `, ${one.was ? `still in ${from}` : `out of ${from}`}` : ''}${one.card ? ', its card landing' : ''}${one.emptied ? ', its old place empty' : ''}${one.toast ? ', notice up' : ''}` : 'no frame after the drop')
    const lost = after.findIndex((one) => !one.into && !one.was)
    return { first: `${at(after[0])}; then ${at(after[1])}`, firstOk: inPlaceAtOnce(after), lost: lost < 0 ? null : `frame ${lost + 1} of ${after.length}: ${at(after[lost])}`, count: after.length }
  }
  {
    await c.go('inbox')
    await wait(600)
    const inboxRow = h.locator('[data-page="inbox"] button[data-row][data-type="capture"]').first()
    const note = await inboxRow.getAttribute('data-id')
    const inFolder = async () => (await c.v('folders:of', 'captures'))[note] ?? null
    await drag(h.locator(`[data-page="inbox"] button[data-row][data-id="${note}"]`), h.locator(`[data-side-folder="${reading.id}"]`), { id: note, there: `aside [data-folder-group="${reading.id}"] [data-side-thing="${note}"]`, here: `[data-page="inbox"] [data-id="${note}"]` })
    check('an Inbox note carried onto a folder in the sidebar goes into it', await until(async () => (await inFolder()) === reading.id), JSON.stringify(await inFolder()))
    const got = landed(await h.evaluate(() => window.__landing ?? []), 'Reading list', 'the Inbox')
    check('let go, the note\'s card is landing in the first frame and the note is under Reading list in the sidebar, out of the Inbox, by the second', got.firstOk, got.first)
    check('in no frame after the drop is the note in neither place, before or after the notice', got.count > 0 && !got.lost, got.lost ?? `${got.count} frames`)
    const ghosts = await h.evaluate(() => (window.__landing ?? []).filter((one) => one.dropped && one.ghost).length)
    check('…and no copy of it stands in the Inbox while it lands', ghosts === 0, `${ghosts} frames`)
    await h.keyboard.press('Meta+z')
    check('⌘Z takes it out of the folder, back to the Inbox', await until(async () => (await inFolder()) === null && (await h.locator(`[data-page="inbox"] [data-id="${note}"]`).count()) > 0))
    // Favorites drawn with a row in it first, a kept page put there from its menu in the sidebar as a person would, then
    // an Inbox note carried onto it by a first-timer. An Inbox note never goes in Favorites (the owner, 19 Dec: "inbox
    // items should not have attributes made for permanent notes. cannot be an inbox and a favourite"): Favorites does
    // not light under it, and letting go there leaves it out.
    const other = page
    const otherRow = h.locator(`aside [data-side-folders-section] [data-side-thing="${other}"]`).first()
    await otherRow.scrollIntoViewIfNeeded().catch(() => {})
    await menu(otherRow, 'Add to Favorites')
    const favorites = h.locator('aside [data-side-drop="pinned"]').first()
    check('a note kept in Favorites from its menu draws Favorites', await until(async () => (await favorites.count()) > 0 && !!(await favorites.boundingBox())?.height))
    await favorites.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    const pinned = async () => (await c.v('pins')).some((one) => one.id === note)
    {
      const a = await h.locator(`[data-page="inbox"] button[data-row][data-id="${note}"]`).boundingBox()
      const b = await favorites.boundingBox()
      await h.mouse.move(a.x + 30, a.y + a.height / 2); await h.mouse.down()
      let lit = false
      for (let i = 1; i <= 14; i++) {
        await h.mouse.move(a.x + 30 + (b.x + 40 - a.x - 30) * (i / 14), a.y + a.height / 2 + (b.y + b.height / 2 - a.y - a.height / 2) * (i / 14))
        await wait(30)
        lit ||= await favorites.evaluate((el) => el.hasAttribute('data-queue-hot'))
      }
      await wait(300)
      lit ||= await favorites.evaluate((el) => el.hasAttribute('data-queue-hot'))
      await h.mouse.up(); await wait(800)
      check('an Inbox note carried over Favorites: Favorites never lights, and letting go there leaves it out of Favorites', !lit && !(await pinned()), `lit ${lit}`)
    }
    await menu(otherRow, 'Remove from Favorites')
    check('the kept page taken out of Favorites again', await until(async () => !(await c.v('pins')).some((one) => one.id === note || one.id === other)))
    // The room a drop opened is gone with it: it came back, empty, once the note was taken out again (17 Dec, in this walk's pictures).
    check('…and no empty drop room is left open in Favorites', await until(() => h.evaluate(() => [...document.querySelectorAll('[data-pin-room]')].every((one) => one.getBoundingClientRect().height < 1))))
  }

  // Carried from under its folder in the sidebar onto "Open on the right", it opens there in its folder's page, as a click
  // on it does: it opened in Everything, with the Inbox's tidy and tasks beside it (the owner, 14 Dec: "why does it seem
  // like it was opened through the inbox route").
  {
    await writingRow().evaluate((el) => el.scrollIntoView({ block: 'start' })); await wait(300)
    const a = await h.locator(`aside [data-side-folders-section] [data-side-thing="${page}"]`).boundingBox()
    const area = await h.locator('[data-split-area]').boundingBox()
    const mid = { x: area.x + area.width / 2, y: area.y + area.height / 2 }
    await h.mouse.move(a.x + 30, a.y + a.height / 2); await h.mouse.down()
    for (let i = 1; i <= 12; i++) (await h.mouse.move(a.x + 30 + ((mid.x - a.x - 30) * i) / 12, a.y + a.height / 2 + ((mid.y - a.y - a.height / 2) * i) / 12), await wait(40))
    await wait(300)
    const right = await h.locator('[data-split-zone="right"]').boundingBox().catch(() => null)
    if (right) for (let i = 1; i <= 8; i++) (await h.mouse.move(mid.x + ((right.x + right.width / 2 - mid.x) * i) / 8, mid.y + ((right.y + right.height / 2 - mid.y) * i) / 8), await wait(40))
    await wait(250); await h.mouse.up(); await wait(1500)
    const opened = await h.evaluate(() => { const all = [...document.querySelectorAll('[data-split-area] [data-pane]')]; const last = all[all.length - 1]; return { panes: all.length, chip: last?.querySelector('[data-place-chip]')?.textContent?.trim() ?? null, rows: last?.querySelectorAll('[data-row]').length ?? 0, tidy: /Today’s tidy|Today's tidy/.test(last?.textContent ?? '') } })
    // In its folder: the note's place names the folder, and no list of everything stands beside it (with the folders in
    // the sidebar, a folder's page draws no list of its own; Everything listed every note and the Inbox's tidy).
    check('a page carried from under its folder in the sidebar to "Open on the right" opens in its folder, never in Everything', !!right && opened.panes === 2 && /To read/.test(opened.chip ?? '') && opened.rows <= 2 && !opened.tidy, JSON.stringify({ zone: !!right, ...opened }))
    // Back to one pane: the left one closed, the right one fills its room as Dia's does, its tab riding the edge in from
    // where it stood, never waiting unseen at the far side while the edge sweeps (the owner, 16 Dec).
    const missed = []
    // A pane holding pinned tabs (the owner's own) stands while they do: each is unpinned from its menu first, as a person
    // would (18 Dec, +owner: the ✕s were all pressed and the pane stood on with its two pinned tabs). Before the frames are
    // watched: unpinned, the kept pane's tab moved 7px, and that move was read as the ride (r17 +owner).
    const pinnedTabs = await h.locator('[data-split-area] [data-pane]').first().locator('[data-tab]:not(:has([data-tab-close]))').count()
    for (let i = 0; i < pinnedTabs; i++) {
      await h.locator('[data-split-area] [data-pane]').first().locator('[data-tab]:not(:has([data-tab-close]))').first().click({ button: 'right', timeout: 2000 }).catch(() => {}); await wait(300)
      await h.locator('[role="menuitem"]', { hasText: 'Unpin tab' }).first().click({ timeout: 2000 }).catch((error) => missed.push(`unpin: ${String(error.message ?? error).split('\n')[0]}`)); await wait(400)
    }
    if (pinnedTabs) await wait(800)
    const firstTabs = await h.locator('[data-split-area] [data-pane]').first().locator('[data-tab-close]').count()
    await h.evaluate(() => {
      const panes = [...document.querySelectorAll('[data-split-area] [data-pane]')]
      const keptKey = panes[panes.length - 1]?.getAttribute('data-pane')
      const tabLeft = () => document.querySelector(`[data-split-area] [data-pane="${keptKey}"] [data-tab-close]`)?.closest('[data-tab]')?.getBoundingClientRect().left ?? document.querySelector(`[data-split-area] [data-pane="${keptKey}"] [data-tab-close]`)?.getBoundingClientRect().left ?? NaN
      const seen = (window.__fill = { before: Math.round(tabLeft()), seen: [], how: [], done: false })
      // Every frame until the tab has moved and then stood still for 12 frames, at most 600 frames: a count of 90 frames
      // from before the clicks ran out under load before the ✕ was even pressed (18 Dec: 793 in every frame).
      let n = 0, still = 0
      const look = () => {
        const x = Math.round(tabLeft()), last = seen.seen.at(-1)
        seen.seen.push(x)
        // Beside each place: how many panes stand, the kept pane's left edge and width, and its running animations (what
        // they move), so a frame where it jumps says whether the pane was gone yet and whether a ride was playing.
        const kept = document.querySelector(`[data-split-area] [data-pane="${keptKey}"]`)
        const box = kept?.getBoundingClientRect()
        seen.how.push(`${document.querySelectorAll('[data-split-area] [data-pane]').length}p ${Math.round(box?.left ?? -1)}+${Math.round(box?.width ?? -1)} ${(kept?.getAnimations({ subtree: true }) ?? []).map((run) => Object.keys(run.effect?.getKeyframes?.()?.[0] ?? {}).filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)).join('/')).join(',') || '-'}`)
        // Where the ride starts, read off the ride itself on the first frame with one pane: the tab's laid-out place (its
        // transforms taken off) plus the start of every running transform over it. Frames read on the page's thread come
        // late under a heavy book (the owner's: one pane at 255+1627 already, the tab at 417 of 338, transforms running),
        // while the ride itself runs on the compositor from its first frame.
        if (seen.from === undefined && document.querySelectorAll('[data-split-area] [data-pane]').length === 1) {
          const tab = kept?.querySelector('[data-tab-close]')?.closest('[data-tab]')
          let rest = tab?.getBoundingClientRect().left ?? NaN, start = 0, rides = 0
          for (let one = tab; one && one !== kept?.parentElement; one = one.parentElement) {
            rest -= new DOMMatrixReadOnly(getComputedStyle(one).transform === 'none' ? undefined : getComputedStyle(one).transform).m41
            for (const run of one.getAnimations()) {
              const first = run.effect?.getKeyframes?.()?.[0]?.transform
              const by = first && /translateX\((-?[\d.]+)px\)/.exec(first)
              if (by && run.playState === 'running') (start += Number(by[1]), rides++)
            }
          }
          seen.from = rides ? Math.round(rest + start) : null
          seen.t0 = performance.now()
        }
        if (seen.t0 !== undefined) seen.how[seen.how.length - 1] += ` @${Math.round(performance.now() - seen.t0)}ms`
        still = x !== seen.before && x === last ? still + 1 : 0
        if (still >= 12 || ++n >= 600) seen.done = true
        else requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    // As a person closes them: the pointer on the left pane's tab, its ✕ shown, pressed; again while that pane stands
    // (capped). Pressed blind with force, as before, a ✕ that took no press closed nothing and the 18 Dec run read the
    // kept tab at 793 in all 600 frames: the left pane ("Thesis") was still there afterwards and the next step closed the
    // right one instead ("Closed “The responsibility of creation”, and its split"). What stops a press is said now.
    for (let i = 0; i < Math.max(firstTabs + pinnedTabs, 1) + 1 && (await h.locator('[data-split-area] [data-pane]').count()) > 1; i++) {
      const tab = h.locator('[data-split-area] [data-pane]').first().locator('[data-tab]:has([data-tab-close])').first()
      await tab.hover({ timeout: 2000 }).catch(() => {})
      await tab.locator('[data-tab-close]').click({ timeout: 2000 }).catch((error) => missed.push(String(error.message ?? error).split('\n').slice(0, 3).join(' ')))
      await wait(300)
    }
    const panesLeft = await h.locator('[data-split-area] [data-pane]').count()
    await until(() => h.evaluate(() => window.__fill.done))
    // Diagnostic, not a check (one-note, 18 Dec: the left pane stayed): the closes asked for, and each pane's tabs after them.
    console.log('split after the closes:', firstTabs, await h.evaluate(() => [...document.querySelectorAll('[data-split-area] [data-pane]')].map((pane) => `${pane.getAttribute('data-pane')}: ${[...pane.querySelectorAll('[data-tab]')].map((tab) => `${tab.getAttribute('data-tab')}${tab.querySelector('[data-tab-close]') ? ' ✕' : ''}`).join(', ')}`)))
    const raw = await h.evaluate(() => window.__fill)
    // Only the frames from the close on: the left pane gone, the right one's tab starts moving.
    const from = raw.seen.findIndex((x) => x !== raw.before)
    const fill = { before: raw.before, seen: from < 0 ? [] : raw.seen.slice(from), after: raw.seen[raw.seen.length - 1], how: from < 0 ? raw.how.slice(-4) : raw.how.slice(Math.max(0, from - 2), from + 4) }
    // The ride's first frame stands where the tab stood, so it is not among these (the frames read from the first that
    // differs): the first one read is a frame into a quick ease out (200 ms, fast at first, panes.tsx FILL_EASE). It
    // rides if that first one is still well short of the end and at least three frames are on the way. Asking the first
    // three all to stay 60px short passed while the ride started by the pane's edge, past the tab by the window's buttons
    // (r20, the ride from the tab's own spot: 793, then 613, 458, 426, to 387).
    const early = fill.seen.slice(0, 3)
    // It rides from where it stood (the ride's own start within 12px of the tab's place before), and is seen on the way
    // where the page's thread draws in time (the sandbox's frames); under a heavy book the ride's start alone says it.
    const seenRiding = early.length > 0 && early[0] > fill.after + 60 && fill.seen.filter((x) => x > fill.after + 1).length >= 3
    const fromSpot = typeof raw.from === 'number' && Math.abs(raw.from - fill.before) <= 12
    check('closing the left split, the right one fills its room with its tab riding in from where it stood (Dia)', panesLeft === 1 && fill.after < fill.before - 100 && fromSpot && (seenRiding || OWNER) && fill.seen.every((x, i) => i === 0 || x <= fill.seen[i - 1] + 1), JSON.stringify({ panesLeft, missed, before: fill.before, rideFrom: raw.from, early, after: fill.after, how: fill.how }))
    await wait(500)
    // Its one tab's ✕ closes the pane (a capped loop: at most three tabs to close).
    for (let i = 0; i < 3 && (await h.locator('[data-split-area] [data-pane]').count()) > 1; i++) {
      await h.locator('[data-split-area] [data-pane]').last().locator('[data-tab-close]').first().click({ force: true }).catch(() => {}); await wait(700)
    }
  }
  // The folder's "Copy link": a link to its page, as a note's Copy link makes one.
  await menu(h.locator(`[data-side-folder="${thesis.id}"]`), 'Copy link')
  // A menu's line runs once the menu has faded out (row-menu.tsx): asked again until the copy is there.
  const link = await until(async () => { const got = await copiedText(c.electron); return (got ?? '').includes(`folder:${thesis.id}`) ? got : null }) ?? await copiedText(c.electron)
  check('"Copy link" copies a link to the folder', (link ?? '').includes(`folder:${thesis.id}`), (link ?? '').slice(0, 80))
  // "Move to…": the one folder picker, the folder put inside the one picked; ⌘Z takes it back out.
  await menu(h.locator(`[data-side-folder="${reading.id}"]`), 'Move to…')
  // Opened once the menu has faded out (row-menu.tsx): asked again until it stands.
  check('"Move to…" opens the folder picker for the folder', (await until(() => h.locator('[data-folder-picker]').isVisible())) && (await h.locator(`[data-folder-pick="${reading.id}"]`).count()) === 0)
  // One tree: "Quotes to keep", made from a gem, is offered like any folder.
  check('a folder\'s "Move to…" offers every Writing folder, the one made from a gem too', (await h.locator(`[data-folder-pick="${quotes?.id}"]`).count()) === 1)
  await h.keyboard.type('Thesis')
  await wait(200)
  await h.keyboard.press('Enter')
  check('↵ puts it inside the folder picked', await until(async () => (await c.v('folders')).find((one) => one.id === reading.id)?.parent === thesis.id))
  // Its notice is up a moment after the move is saved: ⌘Z is pressed once it is, as a person would. The folder is "To read" by now (renamed above).
  check('said with its notice', await until(async () => /Moved “To read” into “Thesis”/.test(await said())), await said())
  await h.keyboard.press('Meta+z')
  check('⌘Z takes it back out', await until(async () => !(await c.v('folders')).find((one) => one.id === reading.id)?.parent))

  // The owner, 6 Dec ("does this sequence of events make sense to you"): a folder of two pages and a gem, its pages put
  // in the Bin one by one. A folder is one list since kept things (19 Dec: a gem is a note, kept in a folder like any):
  // the gem stays on show in it, the folder's title stays, and back later, the gem is still what shows.
  aGem = (await c.v('gems'))[0]?.id
  if (aGem) await c.v('folders:file', [{ type: 'capture', id: aGem }], thesis.id)
  await h.locator(`[data-side-folder="${thesis.id}"]`).click({ modifiers: ['Meta'] }); await wait(1000)
  for (const one of (await ids()).filter((id) => id !== aGem)) { await menu(h.locator(`[data-page="folders"] button[data-row][data-id="${one}"]`), 'Move to the Bin'); await wait(700) }
  check('its pages binned, the folder still lists its gem', !aGem || (await ids()).includes(aGem), JSON.stringify(await ids()))
  check('the title is still the folder\'s', ((await h.locator('[data-folder-title]').textContent()) ?? '').trim().endsWith('Thesis'))
  await shot('folder-pages-emptied')
  await c.go('home')
  await h.locator(`[data-side-folder="${thesis.id}"]`).click({ modifiers: ['Meta'] }); await wait(1000)
  check('come back later, its gem is what shows', !aGem || (await ids()).includes(aGem), JSON.stringify(await ids()))

  // The owner, 6 Dec ("clicking into a folder with notes seems to be hit or miss when it comes to showing the notes
  // inside"): from Writing, a folder never opened before, holding only a gem, opened from the sidebar: its gem shows.
  const fresh = await c.v('folders:make', 'Wisdom')
  if (aGem) await c.v('folders:file', [{ type: 'capture', id: aGem }], fresh)
  await c.go('articles'); await wait(800)
  await h.locator(`[data-side-folder="${fresh}"]`).click({ modifiers: ['Meta'] }); await wait(1000)
  check('a folder holding only a gem, opened from Writing, shows its gem', !aGem || (await ids()).includes(aGem), JSON.stringify(await ids()))

  }
  if (ONLY.includes('second')) {
  // Run alone, it starts where the first part ends: a gem filed in “Wisdom”, for Gems' rows to name, and that folder's
  // page open from the sidebar, its list's search beside it; and as many tabs as the first part leaves open, named
  // at different lengths, so switching tabs later has a crowded row to widen the picked one in (with only two open
  // every tab stood at its full width, and the switch had nothing to show).
  if (!ONLY.includes('first')) {
    aGem = (await c.v('gems'))[0]?.id ?? null
    const wisdom = await c.v('folders:make', 'Wisdom')
    if (aGem) await c.v('folders:file', [{ type: 'capture', id: aGem }], wisdom)
    await c.go('articles'); await wait(800)
    for (const name of ['Thesis', 'Reading for the long essay']) {
      const made = await c.v('folders:make', name); const id = typeof made === 'string' ? made : made.id; await wait(600)
      await h.locator(`[data-side-folder="${id}"]`).click({ modifiers: ['Meta'] }); await wait(1000)
    }
    await h.locator(`[data-side-folder="${wisdom}"]`).click({ modifiers: ['Meta'] }); await wait(1000)
  }

  // An everyday user searches a folder's list in a narrow pane (the owner, 12 Dec: "Search in haligtree" ran past the
  // pane's edge and hid the ⋯): the field opens into the room the icons leave, the ⋯ stays in sight, Esc closes it.
  await c.size(800, 800)
  const magnifier = h.locator('label:has(input[aria-label^="Search in"]):visible').first()
  await magnifier.click(); await wait(500)
  const fit = await h.evaluate(() => {
    const label = document.activeElement?.closest('label')
    const header = label?.closest('header')?.getBoundingClientRect()
    const more = label?.closest('header')?.querySelector('[data-list-more] button, [data-list-more]')?.getBoundingClientRect()
    const box = label?.getBoundingClientRect()
    return box && header ? { pane: Math.round(header.width), field: Math.round(box.width), fieldRight: Math.round(box.right), more: more ? Math.round(more.right) : null, edge: Math.round(header.right) } : null
  })
  await shot('folder-search-narrow')
  check('in a narrow pane the list\'s search opens wide enough to type in, inside the pane, its ⋯ in sight', !!fit && fit.pane <= 600 && fit.field >= 80 && fit.fieldRight <= fit.edge && fit.more !== null && fit.more <= fit.edge, JSON.stringify(fit))
  await h.keyboard.press('Escape'); await wait(500)
  check('Esc closes the search back to its magnifier', Math.round((await magnifier.boundingBox())?.width ?? 0) <= 30, String((await magnifier.boundingBox())?.width))
  await c.size(1180, 800)

  // The owner, 16 Dec: "add a quick switch here to move between notes first and halig" (the book menu), and in Notes first
  // "some kind of option to view the tree in this default obsidian tree look OR, the more native haligtree list from
  // before that came with grouping, filtering, views etc". An everyday user flips the look from the book menu and back
  // with ⌘Z, then in Notes first turns Writing's tree into its list and finds pictures, ages, folders, a group, a search.
  const lookNow = async () => (await c.v('settings')).sidebarLook ?? 'haligtree'
  const lookBefore = await lookNow()
  const bookButton = h.locator('aside button:has([data-sidebar-book-name])').first()
  await bookButton.click(); await wait(400)
  check('the book menu has a "Sidebar look" switch of two beside "Sidebar style"', (await h.locator('[data-look-pair] [data-look-pick]').count()) === 2 && (await h.locator('[data-style-pair]').count()) === 1)
  const other = lookBefore === 'notes' ? 'haligtree' : 'notes'
  await h.locator(`[data-look-pick="${other}"]`).click(); await wait(800)
  check('picking the other look there switches the sidebar to it', await until(async () => (await lookNow()) === other), await lookNow())
  await h.keyboard.press('Meta+z'); await wait(800)
  check('⌘Z puts the look back', await until(async () => (await lookNow()) === lookBefore), await lookNow())
  await bookButton.click(); await wait(400)
  await h.locator('[data-look-pick="notes"]').click().catch(() => h.keyboard.press('Escape')); await wait(900)
  if (await h.locator('[role="menu"]').count()) { await h.keyboard.press('Escape'); await wait(300) }
  check('Notes first is on, its sidebar Writing\'s tree to start', await until(async () => (await lookNow()) === 'notes' && (await h.locator('aside [data-side-tab-tree][data-side-view="tree"]').count()) === 1))
  // Writing as its list, from the sidebar's own right-click: the menu's "Writing as" pair.
  // The panel runs past the window's foot with a long tree: scrolled to its end, as a person scrolls, and right-clicked
  // in the empty room under its last row (a click below the window opened nothing, the 16 Dec run).
  const panel = h.locator('aside [data-side-tab-tree]').first()
  await panel.evaluate((el) => el.scrollIntoView({ block: 'end' })); await wait(400)
  const pbox = await panel.boundingBox()
  if (pbox) await h.mouse.click(pbox.x + pbox.width / 2, pbox.y + pbox.height - 8, { button: 'right' })
  await wait(400)
  await h.locator('[data-menu-pair="Writing as"] [data-pair-pick="List"]').click().catch(() => {}); await wait(1000)
  // The menu stays open for the next change (the owner, 16 Dec); Esc puts it away.
  if (await h.locator('[data-slot="context-menu-content"]').count()) { await h.keyboard.press('Escape'); await wait(300) }
  const listRows = h.locator('aside [data-side-list] button[data-row][data-id]')
  const listed = h.locator('aside [data-side-list] [data-folder-open], aside [data-side-list] button[data-row][data-id]')
  check('"List" turns the sidebar\'s Writing into its list', await until(async () => (await h.locator('aside [data-side-tab-tree][data-side-view="list"]').count()) === 1 && (await listed.count()) > 2), String(await listed.count()))
  // The owner, 16 Dec, on their own book: "what the fuck is this and where are the folders?" (a flat list of pages, each
  // naming its folder, none of the folders). The List is Writing's page: its folders first, each folding open in place on
  // the tree's lines, then only the pages in no folder, by date, with no bar over them ("with context menu consolidated").
  const side = h.locator('aside [data-side-list]')
  const sideOrder = await side.evaluate((root) => [...root.querySelectorAll('[data-folder-open], button[data-row][data-id]')]
    .filter((el) => !el.closest('[data-folder-page-in]')).map((el) => (el.hasAttribute('data-folder-open') ? 'folder' : 'page'))).catch(() => [])
  // The book's Passages folder is out of sight until Writing's menu shows it (lib/folders.ts `useFolders`): not counted.
  const passagesFolder = (await c.v('settings'))?.passagesFolder ?? null
  const folderCount = (await c.v('folders')).filter((one) => !one.parent && !one.archived && one.id !== passagesFolder).length
  check('the List leads with Writing\'s folders, every one before any page', folderCount > 0 && sideOrder.slice(0, folderCount).every((one) => one === 'folder') && sideOrder.filter((one) => one === 'folder').length === folderCount, `${folderCount} folders; ${sideOrder.slice(0, folderCount + 2).join(' ')}`)
  check('no row names a folder: a page in one lives inside it', (await side.locator('[data-row-folder]').count()) === 0, String(await side.locator('[data-row-folder]').count()))
  check('no bar over it: no tabs, no search, no ⋯ (the ribbon is the way about)', (await side.locator('[data-list-tabs], [data-side-list-line], [data-list-search]').count()) === 0)
  // The owner, 25 Dec: "why the heck is the sidebar horizontally scrollable?" The pointer's light, gone out, kept the
  // width of the last row it lit: the sidebar then pulled narrower by its edge, it stood out past the list.
  await listRows.first().hover(); await wait(300)
  const sideEdge = await h.locator('[data-side-width]').boundingBox()
  await h.mouse.move(sideEdge.x + sideEdge.width - 2, sideEdge.y + 300, { steps: 6 }); await wait(400)
  await h.mouse.down(); await h.mouse.move(sideEdge.x - 50, sideEdge.y + 300, { steps: 8 }); await h.mouse.up(); await wait(500)
  const sideways = await h.locator('[data-side-scroll]').evaluate((el) => ({ holds: el.scrollWidth, shows: el.clientWidth }))
  const sideNow = await h.locator('[data-side-width]').boundingBox()
  check('the sidebar pulled narrower by its edge never scrolls sideways', sideNow.x < sideEdge.x - 30 && sideways.holds <= sideways.shows, JSON.stringify({ ...sideways, from: sideEdge.x, to: sideNow.x }))
  await h.mouse.dblclick(sideNow.x + sideNow.width - 2, sideNow.y + 300); await wait(500)
  const firstRow = await listRows.first().evaluate((el) => ({ tile: !!el.querySelector('[data-row-mark]'), text: el.innerText })).catch(() => null)
  check('its pages are Writing\'s rows: a picture or sign in a tile, and an age', !!firstRow && firstRow.tile && /(\d+\s?(m|h|d|w|mo|y)\b|now)/i.test(firstRow.text), JSON.stringify(firstRow))
  // A row's heading and its age come from the same date: "meanings cr…" under "Today" said "1mo" (its making, not its edit).
  const ages = await side.evaluate((root) => {
    const heads = [...root.querySelectorAll('[data-group-head]')]
    return [...root.querySelectorAll('button[data-row][data-id]')].filter((el) => !el.closest('[data-folder-page-in]')).map((row) => {
      const head = heads.filter((one) => one.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1)?.getAttribute('data-group-head') ?? ''
      const age = row.innerText.split('\n').map((line) => line.trim()).reverse().find((line) => /^(now|\d+(m|h|d|w|mo|y))$/.test(line)) ?? ''
      return { head, age, title: row.innerText.split('\n')[0] }
    })
  }).catch(() => [])
  const agrees = ({ head, age }) => {
    const n = Number(age.replace(/\D+/g, '')) || 0
    if (!head || !age) return true
    if (head === 'Today') return /^(now|\d+m|\d+h)$/.test(age)
    if (head === 'Previous 7 days') return /h$/.test(age) || (/^\d+d$/.test(age) && n <= 7)
    if (head === 'Previous 30 days') return /^\d+d$/.test(age) && n <= 31
    return !/^(now|\d+m|\d+h)$/.test(age)
  }
  const wrong = ages.filter((one) => !agrees(one))
  check('every page\'s age agrees with the date heading it stands under', ages.length > 0 && !wrong.length, wrong.length ? JSON.stringify(wrong.slice(0, 3)) : `${ages.length} rows`)
  // A folder unfolds in place: its pages hang inside it, under the tree's lines.
  const fold = side.locator('[data-folder-page-fold]').first()
  const foldOf = await fold.getAttribute('data-folder-page-fold').catch(() => null)
  const inside = side.locator(`[data-folder-page-in="${foldOf}"]`)
  const wasOpen = (await inside.count()) > 0
  await fold.click().catch(() => {}); await wait(700)
  // Open already (as the folder of the page in view is), the press folded it: once more opens it.
  if (wasOpen) { await fold.click().catch(() => {}); await wait(700) }
  console.log('first folder open before the press:', wasOpen)
  check('unfolding a folder shows what it holds inside it, on a tree line', !!foldOf && await until(async () => (await inside.locator('[data-folder-thing], [data-folder-open]').count()) > 0) && (await inside.locator('svg path').count()) > 0, `${foldOf}: ${await inside.locator('[data-folder-thing], [data-folder-open]').count()} inside`)
  await shot('sidebar-writing-list-open')
  await fold.click().catch(() => {}); await wait(500)
  // A folder of pages hangs them on short twigs: no fold's room is kept where no folder is (the owner, 16 Dec: "those
  // horizontal strokes are maybe too long", then "still too long"). The first such folder down the list, as a person
  // opens one after another.
  let twigRun = null
  const folds = side.locator('[data-folder-page-fold]')
  for (let i = 0; i < Math.min(6, await folds.count()) && twigRun === null; i++) {
    const one = folds.nth(i); const id = await one.getAttribute('data-folder-page-fold').catch(() => null)
    await one.click().catch(() => {}); await wait(600)
    twigRun = await side.locator(`[data-folder-page-in="${id}"]`).first().evaluate((level) => {
      const box = level.querySelector('[data-branches]'); const path = box?.querySelector('[data-branch-level]')
      if (!box || box.querySelector('[data-folder-open]')) return null
      const tile = [...box.querySelectorAll('[data-row-mark]')].find((mark) => mark.closest('[data-branches]') === box)
      const x = Number(path?.getAttribute('d')?.match(/^M\s*(-?[\d.]+)/)?.[1])
      return tile && Number.isFinite(x) ? Math.round(tile.getBoundingClientRect().left - (box.getBoundingClientRect().left + x)) : null
    }).catch(() => null)
    await one.click().catch(() => {}); await wait(400)
  }
  check('a folder of pages hangs them on short twigs you can see: 6 to 14px from the trunk to a page\'s tile', twigRun !== null && twigRun >= 6 && twigRun <= 14, String(twigRun))
  // The List ends at its last row and never scrolls sideways (the owner, 16 Dec: "why can i scroll that far?", then "its
  // even horizontally scrolling?").
  const sideScroll = await side.first().evaluate((list) => {
    let box = list.parentElement
    while (box && box.tagName !== 'ASIDE' && !/auto|scroll|hidden/.test(getComputedStyle(box).overflowY)) box = box.parentElement
    if (!box) return null
    const top = box.getBoundingClientRect().top - box.scrollTop; const right = box.getBoundingClientRect().right
    // The list's own foot: a long List draws only the rows near the view (NoteList's VirtualList), so its last drawn row
    // is not its last row; the list itself holds the room for every row.
    const last = list.getBoundingClientRect().bottom - top
    const out = [...box.querySelectorAll('*')].filter((one) => one.getBoundingClientRect().right > right + 1).slice(0, 4).map((one) => `${one.tagName.toLowerCase()}.${String(one.className).slice(0, 50)}`)
    return { wide: box.scrollWidth - box.clientWidth, past: Math.round(box.scrollHeight - Math.max(last, box.clientHeight)), out }
  })
  check('the sidebar List ends at its last row and never scrolls sideways', !!sideScroll && sideScroll.wide <= 0 && sideScroll.past <= 120, JSON.stringify(sideScroll))
  // Two pages of a folder unfolded in the List, picked and ⌘G: the group is made there, under the folder, named in place,
  // folds, and ⇧⌘G takes it apart (it said “Open the folder to group what it holds”).
  {
    let held = null
    for (let i = 0; i < Math.min(6, await folds.count()) && !held; i++) {
      const id = await folds.nth(i).getAttribute('data-folder-page-fold').catch(() => null)
      const level = side.locator(`[data-folder-page-in="${id}"]`).first()
      if (!(await level.count())) { await folds.nth(i).click().catch(() => {}); await wait(600) }
      const pages = level.locator('[data-folder-thing][data-drag-kind="capture"]')
      if (await pages.count() >= 2) held = { level, pages, id }
    }
    const said = { found: !!held }
    if (held) {
      const ids = [await held.pages.nth(0).getAttribute('data-folder-thing'), await held.pages.nth(1).getAttribute('data-folder-thing')]
      const row = (id) => held.level.locator(`[data-folder-thing="${id}"]`).first()
      const block = held.level.locator('[data-group-block]')
      await row(ids[0]).click({ modifiers: ['Meta'] }); await row(ids[1]).click({ modifiers: ['Meta'] }); await wait(200)
      await h.keyboard.press('Meta+g'); await wait(900)
      said.field = await held.level.locator('input[aria-label="Group name"], [aria-label="Group name"]').count()
      await h.keyboard.type('Read together'); await h.keyboard.press('Enter'); await wait(700)
      said.name = (await block.first().locator('[data-group-row]').textContent().catch(() => '')) ?? ''
      said.inside = await block.locator('[data-folder-thing]').count()
      // Its name whole, or given what room there is: the count had taken it (“Rea…”).
      said.cut = await block.first().locator('[data-group-row] .truncate').first().evaluate((one) => one.scrollWidth > one.clientWidth + 1 && one.clientWidth < 70)
      await shot('sidebar-folder-group')
      await block.first().locator('[data-group-row]').click(); await wait(500)
      said.folded = await held.level.locator('[data-group-block] [data-folder-thing]').count()
      await block.first().locator('[data-group-row]').click(); await wait(500)
      await row(ids[0]).click({ modifiers: ['Meta'] }); await row(ids[1]).click({ modifiers: ['Meta'] }); await wait(200)
      await h.keyboard.press('Meta+Shift+g'); await wait(900)
      said.apart = await held.level.locator('[data-group-block]').count()
      said.still = await row(ids[0]).count() + await row(ids[1]).count()
    }
    check('two pages under an unfolded folder in the List are grouped there by ⌘G, named in place, folded, and taken apart by ⇧⌘G',
      said.field === 1 && /Read together/.test(said.name) && !said.cut && said.inside === 2 && said.folded === 0 && said.apart === 0 && said.still === 2, JSON.stringify(said))
  }
  // A note under a folder unfolded in the List opens in that folder, its place chip naming it, never in the Inbox or
  // Gems with their whole list beside it (the owner, 16 Dec: "very confusing").
  {
    const fold = h.locator('aside [data-folder-page-fold]').first()
    const folderId = await fold.getAttribute('data-folder-page-fold').catch(() => null)
    if (folderId && !(await h.locator(`aside [data-folder-page-in="${folderId}"]`).count())) { await fold.click(); await wait(700) }
    const folderName = await h.evaluate((id) => document.querySelector(`aside [data-side-folder="${id}"], aside [data-folder-open="${id}"]`)?.textContent?.trim().split('\n')[0] ?? '', folderId)
    const inner = h.locator(`aside [data-folder-page-in="${folderId}"] button[data-row]`).first()
    await inner.click().catch(() => {}); await wait(1200)
    const where = await h.evaluate(() => ({ page: document.querySelector('[data-pane-front] [data-page], [data-split-area] [data-page]')?.getAttribute('data-page'), chip: document.querySelector('[data-pane-front] [data-place-chip], [data-split-area] [data-place-chip]')?.textContent?.trim() ?? '', tidy: /Today.s tidy/.test(document.querySelector('[data-split-area]')?.textContent ?? '') }))
    check('a note under a folder in the List opens in that folder, never in the Inbox or Gems with their list beside it', !!folderId && where.page === 'folders' && !where.tidy, JSON.stringify({ folderName, ...where }))
  }
  // A note opened from anywhere else shows where it is: its row on screen in the sidebar's List, the folders holding it
  // unfolded, and, in no folder, on screen in the Inbox's list beside it, however far down (the owner, 16 Dec: "how many
  // times do i have to complain abt notes opening but now revealing themselves in the sidebar"). Opened by name with ⌘K.
  {
    // A book with no note in a folder inside a folder (the owner's: every folder at the top) has one made as a person
    // would keep it: History › Renaissance › Florence, a note in each of the two inside, so the List has rows three down.
    if (!(await c.v('folders')).some((one) => one.parent && !one.archived && one.notes > 0)) {
      const idOf = (made) => (typeof made === 'string' ? made : made.id)
      const shelf = await c.v('folders')
      const history = shelf.find((one) => one.name === 'History' && !one.parent && !one.archived)?.id ?? idOf(await c.v('folders:make', 'History', null, 'writing'))
      const renaissance = (await c.v('folders')).find((one) => one.name === 'Renaissance' && one.parent === history)?.id ?? idOf(await c.v('folders:make', 'Renaissance', history, 'writing'))
      const florence = idOf(await c.v('folders:make', 'Florence', renaissance, 'writing'))
      const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
      for (const [folder, text] of [[renaissance, 'Why the Medici paid for painters'], [florence, 'Brunelleschi and the dome nobody could build']]) {
        const id = await c.v('article:new', folder)
        await h.evaluate(([one, body]) => window.api.captures.save(one, { title: body.content[0].content[0].text, body }), [id, doc(text)])
      }
      await wait(600)
    }
    const all = await c.v('folders')
    const deep = all.filter((one) => one.parent && !one.archived && one.notes > 0).map((one) => ({ ...one, up: all.find((up) => up.id === one.parent) })).sort((a, b) => (b.up?.parent ? 1 : 0) - (a.up?.parent ? 1 : 0))[0]
    const inDeep = deep && (await c.v('folders:items', deep.id)).find((one) => one.type === 'capture' && !one.archived)
    // At the owner's window, where the Inbox's list stands beside the open note.
    await c.size(1830, 1100); await wait(700)
    // Every folder folded and the sidebar at its top, as someone who has just come in has it.
    for (let i = 0; i < 20; i++) {
      const open = h.locator('aside [data-folder-page-in]').last()
      if (!(await open.count())) break
      const id = await open.getAttribute('data-folder-page-in')
      await h.locator(`aside [data-folder-page-fold="${id}"]`).first().click(); await wait(350)
    }
    const openNamed = async (name) => {
      await h.keyboard.press('Meta+k'); await wait(500)
      await h.keyboard.type(name.replace(/ #\S+/g, '').slice(0, 40)); await wait(1200)
      await h.keyboard.press('Enter'); await wait(1800)
    }
    // Where a row is in what scrolls it: on screen, whole.
    const seen = (sel) => h.evaluate((sel) => {
      const row = document.querySelector(sel)
      let box = row?.parentElement
      while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
      if (!row || !box) return { drawn: !!row }
      const r = row.getBoundingClientRect(), b = box.getBoundingClientRect()
      return { drawn: true, on: r.top >= b.top - 1 && r.bottom <= b.bottom + 1, top: Math.round(r.top - b.top), room: Math.round(b.height) }
    }, sel)
    if (inDeep) await openNamed(inDeep.title)
    const sideSeen = inDeep ? await seen(`aside [data-folder-thing="${inDeep.id}"]`) : null
    check('a note two folders down, opened with ⌘K, shows its row in the sidebar, its folders unfolded', !!sideSeen?.on, JSON.stringify({ note: inDeep?.title, folder: deep?.name, in: deep?.up?.name, ...sideSeen }))
    await shot('list-reveals-note')
    // A note in a folder has the page to itself beside the sidebar's tree: its folder's list came back beside it as the
    // folder's page was given its folders again (16 Dec).
    const listToo = await h.locator('[data-page="folders"] button[data-row]').evaluateAll((all) => all.filter((one) => one.checkVisibility() && !one.closest('[data-apart="foot"], [data-related], [data-mentions]') && one.getBoundingClientRect().right < innerWidth / 2 && one.getBoundingClientRect().top < innerHeight).length)
    check('a note in a folder has the page to itself beside the tree, no list of its folder beside it', listToo === 0, `${listToo} rows`)
    // The contents beside the words, never over them, after the window grew and the list beside it went.
    const beside = await h.evaluate(() => {
      const nav = [...document.querySelectorAll('.mf-rail[data-wide]')].find((one) => one.getClientRects().length)
      const words = nav && [...document.querySelectorAll('.ProseMirror')].find((one) => one.getClientRects().length && nav.offsetParent.contains(one))
      // No contents at all for a note with fewer than two headings (the owner's book's notes, +owner): nothing to stand clear.
      const heads = [...document.querySelectorAll('[data-split-area] .ProseMirror')].filter((one) => one.getClientRects().length).reduce((n, one) => n + one.querySelectorAll('h1, h2, h3').length, 0)
      return words ? { nav: Math.round(nav.getBoundingClientRect().left), words: Math.round(words.getBoundingClientRect().right - parseFloat(getComputedStyle(words).paddingRight)) } : { rail: !!nav, heads }
    })
    check('“On this page” stands clear of the words once the page beside it has moved', beside?.nav !== undefined ? beside.nav >= beside.words : beside?.rail === false && beside.heads < 2, JSON.stringify(beside))
    // Every name in the List keeps room to be read, however deep, and the top level stands on one left edge.
    const list = await h.evaluate(() => {
      const left = (one) => Math.round(one.getBoundingClientRect().left)
      const names = [...document.querySelectorAll('aside [data-side-list] [data-folder-page-in] :is([data-folder-open], [data-row])')].map((row) => Math.round((row.querySelector('[data-folder-row-name]') ?? row.querySelector('.private-text:not([data-row-mark])')).getBoundingClientRect().width))
      // Folders and loose pages: Favorites' rows hang indented under their own heading since the owner asked (18 Dec, "does
      // not really look like its inside"), checked on their own further down.
      const tops = [...document.querySelectorAll('aside [data-side-list] [data-row-mark]')].filter((one) => !one.closest('[data-folder-page-in]') && !one.closest('[data-pin-listed]')).map(left)
      return { least: Math.min(...names), rows: names.length, edges: [...new Set(tops)], pins: document.querySelectorAll('aside [data-pin-listed]').length }
    })
    check('in the List every nested name has room to be read, three folders down too', list.rows > 3 && list.least >= 36, JSON.stringify(list))
    // What is in a folder is the row a loose page is: the same tile, its age under its name (the owner, 16 Dec: "notice how
    // the thumbnails are the same size").
    const same = await h.evaluate(() => {
      const of = (sel) => [...document.querySelectorAll(sel)].map((row) => { const tile = row.querySelector('[data-row-mark]').getBoundingClientRect(); return { tile: Math.round(tile.width), tall: Math.round(row.getBoundingClientRect().height), under: !!row.querySelector('[data-row-under], [data-folder-held]')?.checkVisibility() } })
      return { loose: of('aside [data-side-list] button[data-row][data-id]:not([data-folder-page-in] *)')[0], inside: of('aside [data-side-list] [data-folder-page-in] button[data-row][data-id]') }
    })
    check('in the List a note in a folder is drawn as a loose one is: the same size of picture, its age under its name', !!same.loose && same.inside.length > 0 && same.inside.every((one) => one.tile === same.loose.tile && one.under && Math.abs(one.tall - same.loose.tall) <= 2), JSON.stringify({ loose: same.loose, inside: same.inside.slice(0, 4) }))
    // One list, not two: a page in an unfolded folder answers as a loose one does, in its menu, its picks, its privacy, its
    // order and its search (the owner, 16 Dec, of a copy with 6 of the 15 lines: "why are you failing to literally copy?").
    {
      const looseRow = h.locator('aside [data-side-list] button[data-row][data-type="capture"]:not([data-folder-page-in] *)').first()
      const nestedRow = h.locator('aside [data-side-list] [data-folder-page-in] button[data-row][data-type="capture"]').first()
      const nestedId = await nestedRow.getAttribute('data-id').catch(() => null)
      const nested = h.locator(`aside [data-side-list] [data-folder-page-in] button[data-row][data-id="${nestedId}"]`).first()
      const lines = async (row) => {
        await row.scrollIntoViewIfNeeded(); await row.click({ button: 'right' }); await wait(350)
        const said = await h.locator('[role="menu"]').last().locator('[role="menuitem"]').evaluateAll((all) => all.map((one) => (one.querySelector('[data-menu-label]') ?? one).textContent.trim().slice(0, 18)))
        await h.keyboard.press('Escape'); await wait(300)
        return said
      }
      const [ofLoose, ofNested] = [await lines(looseRow), await lines(nested)]
      const missing = ofLoose.filter((one) => !ofNested.includes(one))
      // No “Take out of” its folder: “Move to…” offers Writing's top (the owner, 20 Dec).
      check('in the List a page in a folder has every line of a loose page\'s menu, and no “Take out of” its folder', ofLoose.length > 5 && !missing.length && !ofNested.some((one) => /^Take out of/.test(one)), JSON.stringify({ ofLoose, ofNested, missing }))
      // ⌘-click picks both, across the folder's edge; ⌫ would take both, Esc lets both go.
      const tabs = () => h.locator('[data-tab-key], [role="tab"]').count()
      const tabsBefore = await tabs()
      await nested.click({ modifiers: ['Meta'] }); await looseRow.click({ modifiers: ['Meta'] }); await wait(300)
      const picks = () => h.locator('aside [data-side-list] button[data-row][data-picked]').count()
      const both = await picks()
      await shot('list-picked-across')
      await h.keyboard.press('Escape'); await wait(300)
      const none = await picks()
      await nested.focus(); await h.keyboard.press('Meta+a'); await wait(400)
      const all = await picks()
      await h.keyboard.press('Escape'); await wait(300)
      check('…⌘-click picks it and a loose one together and opens no tab, ⌘A picks them all, Esc lets go', both === 2 && none === 0 && all > 2 && (await picks()) === 0 && (await tabs()) === tabsBefore, JSON.stringify({ both, none, all }))
      // ↓ goes from row to row, folders and what is in them alike.
      await nested.focus(); await h.keyboard.press('ArrowDown'); await wait(200)
      check('…↓ goes on to the next row', await h.evaluate((id) => { const at = document.activeElement; return !!at?.closest('aside [data-side-list]') && at.dataset.id !== id }, nestedId))
      // Private: its name blurred as a loose one's is.
      const other = await h.evaluate((id) => [...document.querySelectorAll('aside [data-side-list] [data-folder-page-in] button[data-row][data-type="capture"]')].find((one) => one.dataset.id !== id && !one.hasAttribute('data-open') && !one.hasAttribute('aria-current'))?.dataset.id, nestedId)
      const closed = h.locator(`aside [data-side-list] [data-folder-page-in] button[data-row][data-id="${other}"]`).first()
      // Private is the note's own page's line, in its “…” (the owner, 20 Dec: the rare lines "only on note page"): opened,
      // made private there, then another opened so this one's name is no longer the open page's.
      const more = (id) => h.locator(`[data-open="${id}"] [data-note-head] [aria-label="More"]`).first()
      await closed.scrollIntoViewIfNeeded(); await closed.click(); await wait(900)
      await more(other).click({ timeout: 4000 }).catch(() => {}); await wait(400)
      await h.locator('[role="menuitem"]', { hasText: 'Make it private' }).last().click({ timeout: 4000 }).catch(() => {}); await wait(800)
      // Its tab too (24 Dec): plain while it is open, for its words are on the page, and blurred once another tab is on
      // show. Not with the pointer on it.
      const tabName = (which) => h.evaluate((which) => {
        const one = [...document.querySelectorAll('[data-tabs] [data-tab-name]')].find((each) => (which === 'on') === !!each.closest('[data-tab-on]') && (which === 'on' || each.hasAttribute('data-private')))
        const veiled = one && [one, ...one.querySelectorAll('*')].some((each) => /blur\(/.test(getComputedStyle(each).filter))
        return { name: !!one, veiled: !!veiled, off: document.documentElement.hasAttribute('data-noblur') }
      }, which)
      await h.mouse.move(900, 500); await wait(300)
      const openTab = await tabName('on')
      await h.keyboard.press('Meta+t'); await wait(900)
      const leftTab = await tabName('off')
      await h.keyboard.press('Meta+w'); await wait(700)
      check('…made private while open: its name is plain in its tab, as its words are on the page, and blurred there once another tab is on show (plain, if “Blur private notes” is off)',
        openTab.name && !openTab.veiled && leftTab.name && (leftTab.veiled || leftTab.off), JSON.stringify({ openTab, leftTab }))
      await nested.click(); await wait(900)
      // The keys gone on to the next row: the one they are on shows its name too.
      await h.mouse.move(900, 500); await h.keyboard.press('ArrowDown'); await wait(400)
      // One not open: the open page's name is plain by design (main.css `[data-private][data-open]`).
      // With “Blur private notes” off in Settings (the owner's book) a private name shows plainly by their choice: marked
      // private, never blurred.
      const veiled = await closed.evaluate((row) => row.matches('[data-private]') && (document.documentElement.hasAttribute('data-noblur') || [...row.querySelectorAll('.private-text')].some((one) => /blur\(/.test(getComputedStyle(one).filter))))
      await shot('list-private-in-folder')
      const veilSaid = veiled || await closed.evaluate((row) => ({ html: row.outerHTML.slice(0, 260), focus: row.contains(document.activeElement), at: document.activeElement?.outerHTML.slice(0, 140), hover: row.matches(':hover'), menu: document.querySelectorAll('[role="menu"]').length, names: [...row.querySelectorAll('.private-text')].map((one) => getComputedStyle(one).filter), settings: document.documentElement.outerHTML.slice(0, 300) })).catch((error) => String(error))
      check('…made private, its name is blurred there (plain, if “Blur private notes” is off)', veiled, JSON.stringify(veilSaid))
      // Moved to the Bin by its key, it keeps its secret there too: every list but the sidebar's named it plainly (24 Dec).
      await closed.focus(); await h.keyboard.press('Backspace'); await wait(900)
      await c.go('discarded'); await h.mouse.move(900, 20); await wait(700)
      const binned = await h.evaluate((id) => {
        const row = document.querySelector(`[data-page="discarded"] [data-id="${id}"]`)
        const names = row ? [row, ...row.querySelectorAll('*')].filter((one) => one.matches('.private-text')) : []
        return { row: !!row, veiled: names.length > 0 && names.every((one) => /blur\(/.test(getComputedStyle(one).filter)), off: document.documentElement.hasAttribute('data-noblur') }
      }, other)
      await shot('bin-private')
      check('…and in the Bin its name is blurred too (plain, if “Blur private notes” is off)', binned.row && (binned.veiled || binned.off), JSON.stringify(binned))
      await h.keyboard.press('Meta+z'); await wait(900)
      await nested.click(); await wait(700)
      await closed.click(); await wait(900)
      await more(other).click({ timeout: 4000 }).catch(() => {}); await wait(400)
      await h.locator('[role="menuitem"]', { hasText: 'Make it not private' }).last().click({ timeout: 4000 }).catch(() => {}); await wait(600)
      // Search, asked for from far down the list: the field takes the words, and only what matches stands, in folders too.
      const name = (await nested.locator('.private-text:not([data-row-mark]):not([data-row-mark] *)').first().innerText()).trim().slice(0, 12)
      await looseRow.click({ button: 'right' }).catch(() => {}); await h.keyboard.press('Escape'); await wait(200)
      const side = h.locator('aside [data-side-list]').first()
      await side.evaluate((el) => el.scrollIntoView({ block: 'end' })); await wait(300)
      const sized = await side.boundingBox()
      await h.mouse.click(sized.x + sized.width / 2, Math.min(sized.y + sized.height, (await h.evaluate(() => innerHeight)) - 66) - 8, { button: 'right' }); await wait(400); await shot('list-search-menu')
      await h.locator('[role="menuitem"]', { hasText: 'Search in Writing' }).last().click(); await wait(900)
      await h.keyboard.type(name, { delay: 25 }); await wait(600)
      const found = await h.evaluate(() => ({ field: document.activeElement?.closest('[data-side-list-line]') ? document.activeElement.value : null, rows: [...document.querySelectorAll('aside [data-side-list] button[data-row][data-id]')].map((one) => one.dataset.id) }))
      await shot('list-searched')
      check('…“Search in Writing” takes the words typed, and finds it in its folder with nothing else left standing', found.field === name && found.rows.includes(nestedId) && found.rows.length < 6, JSON.stringify({ name, nestedId, found }))
      // Nothing by those words: said there, not a bare list. Then the same search on Writing's own page: it finds the note
      // in its folder too, and stood saying “Nothing matches” under every folder (22 Dec).
      await h.keyboard.press('Meta+a'); await h.keyboard.type('zzqx', { delay: 25 }); await wait(500)
      const bare = await h.evaluate(() => /Nothing matches/.test(document.querySelector('aside [data-side-list]')?.innerText ?? ''))
      await h.keyboard.press('Escape'); await wait(500)
      await c.go('articles')
      const onPage = () => h.evaluate(() => { const page = document.querySelector('[data-page="articles"]'); return {
        rows: [...page.querySelectorAll('button[data-row][data-id]')].map((one) => one.dataset.id), folders: page.querySelectorAll('[data-folder-rows] [data-folder-open]').length, none: /Nothing matches/.test(page.innerText),
        count: page.querySelector('[data-list-count]')?.innerText.replace(/\s+/g, ' ') ?? null, at: document.activeElement?.dataset.id ?? null } })
      const whole = await onPage()
      await h.locator('[data-page="articles"] label[data-list-search]').first().click(); await wait(300)
      await h.keyboard.type(name, { delay: 25 }); await wait(700)
      const hit = await onPage(); await shot('page-searched')
      await h.keyboard.press('Enter'); await wait(300)
      const at = (await onPage()).at
      await h.locator('[data-page="articles"] label[data-list-search]').first().click(); await h.keyboard.press('Meta+a'); await h.keyboard.type('zzqx', { delay: 25 }); await wait(700)
      const nothing = await onPage(); await shot('page-searched-none')
      check('…and Writing\'s own page finds it in its folder too: only the folders holding a match, the count right, ↵ on a row found, “Nothing matches” only when nothing does',
        bare && hit.rows.includes(nestedId) && hit.folders > 0 && hit.folders < whole.folders && !hit.none && Number.parseInt(hit.count) === hit.rows.length && hit.rows.includes(at) && nothing.none && !nothing.folders && !nothing.rows.length,
        JSON.stringify({ name, nestedId, bare, whole: { ...whole, rows: whole.rows.length }, hit, at, nothing }))
      await h.keyboard.press('Escape'); await wait(500)
    }
    check('in the List, folders and loose pages stand on one left edge', list.edges.length > 0 && Math.max(...list.edges) - Math.min(...list.edges) <= 1, JSON.stringify(list))
    // Every folder's line drops from under its own icon, its middle, at every depth (the owner, 16 Dec: "isnt the stick
    // supposed to start where the icon of the parent start").
    const trunks = await h.evaluate(() => [...document.querySelectorAll('aside [data-side-list] [data-folder-page-in]')].map((level) => {
      const id = level.getAttribute('data-folder-page-in')
      const icon = document.querySelector(`aside [data-side-list] [data-folder-open="${id}"] [data-row-mark]`)?.getBoundingClientRect()
      const box = level.querySelector('[data-branches]')
      const x = Number(box?.querySelector('[data-branch-level]')?.getAttribute('d')?.match(/^M\s*(-?[\d.]+)/)?.[1])
      return icon && Number.isFinite(x) ? { id, icon: [Math.round(icon.left), Math.round(icon.right)], off: Math.round((box.getBoundingClientRect().left + x - (icon.left + icon.width / 2)) * 10) / 10 } : null
    }).filter(Boolean))
    check('in the List, every folder\'s line drops from the middle of its own icon, at every depth', trunks.length > 0 && trunks.every((one) => Math.abs(one.off) <= 2), JSON.stringify(trunks))
    // The example book's Mona Lisa; in another book (the owner's) its oldest titled note still in the Inbox.
    // One whose name no other note starts the same way, so ⌘K's top row is it.
    const every = await h.evaluate(() => window.api.captures.list())
    const head = (one) => (one.label ?? '').replace(/ #\S+/g, '').trim().slice(0, 40).toLowerCase()
    // Archived ones are open too, but out of the Inbox (keepInbox): the owner's “Rune Sentinel” is one (r17 +owner).
    const inbox = every.filter((one) => one.status === 'open' && !one.archivedAt && !one.private && head(one).length > 5 && every.filter((other) => head(other) === head(one)).length === 1)
    const old = inbox.find((one) => /^Mona Lisa/.test(one.label)) ?? [...inbox].sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)))[0]
    if (old) await openNamed(old.label.trim())
    const openId = old?.id ?? null
    // What ⌘K opened, by its tab's name, and whether the Inbox's older ones are on show: said when the row is not there.
    const opened = await h.evaluate(() => ({ tab: document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim().slice(0, 40) ?? null, older: !!document.querySelector('[data-inbox-older="shown"]'), more: [...document.querySelectorAll('[data-show-more]')].map((one) => one.textContent.trim()) }))
    const inboxSeen = openId ? await seen(`[data-page] [data-row][data-id="${openId}"]`) : { drawn: false }
    check('an old note in the Inbox, opened with ⌘K, shows its row in the list beside it', !!inboxSeen.on, JSON.stringify({ note: old?.label?.slice(0, 40), ...opened, ...inboxSeen }))
    await shot('inbox-reveals-note')
    await c.size(1180, 800); await wait(700)
  }
  // The sidebar's right edge widens it under the hand and keeps that width; a double-click gives back its own (the owner,
  // 16 Dec: "why cant i adjust the width of the sidebar even a little?").
  const widthSide = h.locator('aside:has([data-side-width])').first()
  const edge = widthSide.locator('[data-side-width]').first()
  const wideBefore = await widthSide.evaluate((el) => el.getBoundingClientRect().width).catch(() => 0)
  const grip = await edge.boundingBox().catch(() => null)
  if (grip) {
    const y = grip.y + grip.height / 2
    await h.mouse.move(grip.x + grip.width / 2, y); await h.mouse.down()
    // The page beside it is laid out once, as the edge is let go, never on each move: a long note rewrapped every line
    // of itself then, and the window drew a frame in every two or three (23 Dec).
    const pageAt = () => h.evaluate(() => {
      const card = [...document.querySelectorAll('[data-pane-card]')].find((one) => one.checkVisibility())
      const page = [...card.children].find((one) => !/^(absolute|fixed)$/.test(getComputedStyle(one).position))
      return { page: page.offsetWidth, card: card.clientWidth }
    })
    const still = [await pageAt()]
    for (let i = 1; i <= 6; i++) { await h.mouse.move(grip.x + grip.width / 2 + i * 10, y); await wait(30); still.push(await pageAt()) }
    await h.mouse.up(); await wait(500)
    const settled = await pageAt()
    check('while the sidebar\'s edge is dragged the page beside it keeps its width, and is laid out once at the new one as it is let go',
      new Set(still.map((one) => one.page)).size === 1 && new Set(still.map((one) => one.card)).size > 3 && Math.abs(settled.page - settled.card) <= 1, JSON.stringify({ still, settled }))
  }
  // Another app comes in front mid-drag, so the letting go is never seen: the edge gives the pointer back all the same, or
  // the next press anywhere was the edge's and began a drag of its own (22 Dec).
  if (grip) {
    const at = await edge.boundingBox()
    await h.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await h.mouse.down()
    const freed = await edge.evaluate((el) => { const had = el.hasPointerCapture(1); window.dispatchEvent(new Event('blur')); return { had, has: el.hasPointerCapture(1) } })
    await h.mouse.up()
    check('the window left mid-drag: the sidebar\'s edge lets the pointer go', freed.had && !freed.has, JSON.stringify(freed))
  }
  const wideAfter = await widthSide.evaluate((el) => el.getBoundingClientRect().width).catch(() => 0)
  const keptWide = (await c.v('settings')).sidebarWidth
  check('letting go of the sidebar\'s edge ends the drag: no resize cursor or lit edge left behind', !(await h.evaluate(() => document.documentElement.hasAttribute('data-resizing'))))
  check('dragging the sidebar\'s edge 60px widens it by as much, and the width is kept', !!grip && Math.abs(wideAfter - wideBefore - 60) <= 3 && Math.abs(keptWide - wideAfter) <= 2, `${Math.round(wideBefore)} → ${Math.round(wideAfter)}, kept ${keptWide}`)
  // Notices are centred on the page, however wide the sidebar beside it (22 Dec: up to 120px left of its middle).
  const middles = await h.evaluate(() => {
    const mid = (el) => { const box = el?.getBoundingClientRect(); return box ? Math.round((box.left + box.right) / 2) : -1 }
    return { notice: mid([...document.querySelectorAll('[data-toast-lane] > div')].at(-1)), page: mid([...document.querySelectorAll('[data-pane]')].find((one) => one.checkVisibility())) }
  })
  check('with the sidebar widened, a notice still stands at the page\'s middle', Math.abs(middles.notice - middles.page) <= 8, JSON.stringify(middles))
  await edge.dblclick().catch(() => {}); await wait(600)
  const wideBack = await widthSide.evaluate((el) => el.getBoundingClientRect().width).catch(() => 0)
  check('a double-click on its edge gives the sidebar back its own width', Math.abs(wideBack - wideBefore) <= 2 && !(await c.v('settings')).sidebarWidth, `${Math.round(wideBack)} against ${Math.round(wideBefore)}`)
  // The fold-all button beside the search reaches Writing's folders of pages too: all shut, then all open (the owner,
  // 16 Dec: "does not work", "Films and books" and "History" stayed open).
  {
    const button = h.locator('[data-side-fold-all]').first()
    const open = () => h.locator('aside [data-folder-page-in]').count()
    // From all shut, however many presses that takes; then one press opens them and the next shuts them.
    for (let i = 0; i < 2 && (await button.getAttribute('data-side-fold-all')) !== 'unfold'; i++) { await button.click(); await wait(800) }
    const shut = await open()
    await button.click(); await wait(800)
    const opened = await open()
    await button.click(); await wait(800)
    const shutAgain = await open()
    check('the fold-all button unfolds every folder of pages in the sidebar, and folds them all again', shut === 0 && opened > 0 && shutAgain === 0, JSON.stringify({ shut, opened, shutAgain }))
  }
  // A loose page of the List carried as a person carries it: its card is as long as its words (never a long empty bar),
  // Favorites says it takes it from the pick-up, and let go there the page is in it (the owner, 16 Dec: "why so long all
  // of a sudden?", "is there a reason i cant drag into the favorites section?").
  {
    // Folded shut with the rest by the step before: opened again by its own title, as a person would.
    const title = h.locator('aside [data-side-section-handle="pinned"]').first()
    if ((await title.getAttribute('aria-expanded').catch(() => null)) === 'false') (await title.click(), await wait(500))
    const loose = h.locator('aside [data-side-list] button[data-row][data-id]:not([data-folder-page-in] *)').first()
    // From far down the list, Favorites out of sight above: held at the top edge over a folder, the list scrolls up to it.
    await loose.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => {}); await wait(300)
    const id = await loose.getAttribute('data-id').catch(() => null)
    const from = await loose.boundingBox().catch(() => null)
    const card = () => h.evaluate(() => {
      const one = [...document.querySelectorAll('[data-carried-card]')].filter((it) => it.getBoundingClientRect().width > 0 && it.checkVisibility({ opacityProperty: true })).at(-1)
      if (!one) return null
      const box = one.getBoundingClientRect(), range = document.createRange()
      const name = one.querySelector('.private-text'), label = [...one.querySelectorAll('[data-drag-label]')].at(-1)
      // Its own words end it: what letting go does hangs under it on a tag (carry.tsx CarriedCard), outside its box.
      range.selectNodeContents(name)
      return { left: Math.round(box.left), empty: Math.round(box.right - Math.min(box.right, range.getBoundingClientRect().right)), cut: name.scrollWidth > name.clientWidth + 1, says: label?.textContent ?? '' }
    })
    const ups = [] // where Favorites stands as the list scrolls up to it
    let held = null, well = null, over = null, at = null, opened = null, settled = null
    if (from) {
      const start = { x: from.x + 60, y: from.y + from.height / 2 }
      // The place itself, as it stands on screen: measured before anything is carried, since its room opens as the list brings it under the hand.
      const place = () => h.evaluate(() => { const one = document.querySelector('[data-pin-panel]'); const box = one?.getBoundingClientRect(); return box ? { x: box.left, y: box.bottom - 8, h: box.height, under: document.querySelector('aside [data-side-list] [data-folder-open]')?.getBoundingClientRect().top } : null })
      const closed = await place()
      await h.mouse.move(start.x, start.y); await h.mouse.down()
      await h.mouse.move(start.x + 4, start.y - 14, { steps: 6 }); await wait(450)
      held = { ...(await card()), hand: start.x + 4 }
      await shot('list-carried')
      well = await h.evaluate(() => { const one = [...document.querySelectorAll('[data-pin-panel]')].find((it) => it.checkVisibility({ visibilityProperty: true, opacityProperty: true })); return one ? { name: one.querySelector('[data-side-heading]').textContent, dashed: !!one.querySelector('[data-drop-well]') } : null })
      for (let i = 0; i < 40 && ((at = await place())?.y ?? 0) < 110; i++) { await h.mouse.move(start.x, 96 + (i % 2), { steps: 6 }); await wait(250); ups.push(Math.round(at?.y ?? 0)) }
      await h.mouse.move(at.x + 70, at.y, { steps: 12 }); await wait(450)
      // As a group takes a row: the panel grows by a row's room, and what is under it makes way.
      const grown = await place()
      opened = { panel: Math.round(grown.h - closed.h), under: Math.round(grown.under - grown.y - closed.under + closed.y + grown.h - closed.h), rooms: await h.evaluate(() => [...document.querySelectorAll('[data-pin-room]')].filter((one) => one.getBoundingClientRect().height > 20).length) }
      over = { ...(await card()), hand: at.x + 70 }
      await shot('list-over-favorites')
      // Let go: frame by frame, the panel keeps its height, its row standing in the room from the frame the room goes.
      await h.evaluate(() => { const seen = (window.__pinFrames = []), trace = (window.__pinTrace = []); const end = performance.now() + 900; const read = () => { const one = document.querySelector('[data-pin-panel]'); if (one) { seen.push(Math.round(one.getBoundingClientRect().height)); const now = `${seen.at(-1)} ${one.querySelectorAll('[data-pin-row]').length} rows, ${[...one.querySelectorAll('[data-pin-room]')].map((room) => ['here', 'held', 'landed'].filter((name) => name in room.dataset).join('+') || '-').join(' ')}`; if (trace.at(-1) !== now) trace.push(now) }; if (performance.now() < end) requestAnimationFrame(read) }; read() })
      await h.mouse.up(); await wait(60); await shot('list-dropped-favorites'); await wait(1000)
      settled = await h.evaluate(() => ({ least: Math.min(...window.__pinFrames), most: Math.max(...window.__pinFrames), frames: window.__pinFrames.length, trace: window.__pinTrace }))
      await shot('list-in-favorites')
    }
    check('a page carried from the List rides in a card no longer than its words, held near its start', !!held && held.empty <= 16 && over.empty <= 16 && [held, over].every((one) => one.hand - one.left >= 0 && one.hand - one.left <= 18), JSON.stringify({ held, over }))
    check('…Favorites takes it as a group takes a row: its own name kept, one row of room open under the hand, what is below making way, and the panel never jumping as the row lands',
      ups.length > 0 && !!well && /^Favorites/.test(well.name) && !well.dashed && opened.rooms === 1 && opened.panel >= 48 && opened.panel <= 60 && Math.abs(opened.under - opened.panel) <= 2 && settled.most - settled.least <= 6, JSON.stringify({ well, opened, settled, ups }))
    check('…the card says “Add to Favorites” over it, and let go there the page is in Favorites',
      over?.says === 'Add to Favorites' && (await c.v('pins')).some((one) => one.id === id), JSON.stringify({ well, over, id }))
    // Inside Favorites, and looking it: its rows hang off the heading on the tree line, indented as a folder's pages are,
    // not level with the heading as a list of their own (the owner, 18 Dec: "does not really look like its inside, does it?").
    const inside = await h.evaluate(() => {
      const head = document.querySelector('aside [data-side-section-handle="pinned"]')?.getBoundingClientRect()
      const row = document.querySelector('aside [data-pin-panel] [data-powers-pin]')
      const tile = (row?.querySelector('[data-row-mark]') ?? row)?.getBoundingClientRect()
      const lines = row?.closest('[data-branches]')?.querySelector(':scope > svg[data-branch-lines] path')
      return { indent: head && tile ? Math.round(tile.left - head.left) : null, line: !!lines?.getAttribute('d') }
    })
    check('Favorites in the List: its rows hang off its heading on the tree line, indented under it', (inside.indent ?? 0) >= 16 && inside.line, JSON.stringify(inside))
    // The open one's name stays where it was: heavier, never pushed across its row and cut.
    const pin = h.locator('aside [data-powers-pin]').first()
    const nameAt = () => pin.evaluate((el) => { const one = [...el.querySelectorAll('span')].filter((it) => !it.children.length && /can do/.test(it.textContent) && it.checkVisibility({ visibilityProperty: true })).at(-1); return Math.round(one.getBoundingClientRect().left) })
    const quietAt = await nameAt(); await pin.click(); await wait(700); const litAt = await nameAt()
    await shot('favorite-open')
    check('a favorite opened from the List keeps its name where it was', Math.abs(litAt - quietAt) <= 1, `${quietAt} → ${litAt}`)
  }
  // One right-click on the panel's empty room holds what the bar and the head offered, and the way back to the tree.
  await panel.evaluate((el) => el.scrollIntoView({ block: 'end' })); await wait(400)
  const room = await panel.boundingBox()
  const underClick = room ? await h.evaluate(([x, y]) => { const el = document.elementFromPoint(x, y); return el ? `${el.tagName} ${[...el.attributes].map((one) => one.name).filter((n) => n.startsWith('data-')).join(' ')}` : 'none' }, [room.x + room.width / 2, room.y + room.height - 8]) : 'no panel'
  if (room) await h.mouse.click(room.x + room.width / 2, room.y + room.height - 8, { button: 'right' })
  await wait(400)
  const menuText = (await h.locator('[role="menu"]').last().innerText().catch(() => '')) ?? ''
  // "Read through" from here stopped the window (the owner, 18 Dec: "get rid of the readthrough feature"): it is gone.
  check('the List\'s right-click has no "Read through"', !!menuText && !menuText.includes('Read through'), menuText.replace(/\s+/g, ' ').slice(0, 200))
  check('the List\'s right-click holds New note, New folder, Sort and "Writing as"', ['New note', 'New folder', 'Sort', 'Search in Writing'].every((word) => menuText.includes(word)) && (await h.locator('[data-menu-pair="Writing as"] [data-pair-pick="Tree"]').count()) === 1, menuText.replace(/\s+/g, ' ').slice(0, 160) + ` under: ${underClick}`)
  // Only this list's and the sidebar's own: the app's own (a new book, its name, the sandbox, the keys, Settings) live elsewhere
  // (the owner, 18 Dec: "the space menu does not need" them).
  check('the List\'s right-click has no “New book…”, “Rename the book…”, “Open the sandbox…”, “Keyboard shortcuts” or “Settings”', !['New book', 'Rename the book', 'Open the sandbox', 'Keyboard shortcuts', 'Settings'].some((word) => menuText.includes(word)), menuText.replace(/\s+/g, ' ').slice(0, 300))
  await shot('sidebar-writing-list')
  await h.locator('[data-menu-pair="Writing as"] [data-pair-pick="Tree"]').click().catch(() => {}); await wait(800)
  if (await h.locator('[data-slot="context-menu-content"]').count()) { await h.keyboard.press('Escape'); await wait(300) }
  check('"Tree" there brings Writing\'s file tree back', await until(async () => (await h.locator('aside [data-side-tab-tree][data-side-view="tree"]').count()) === 1))
  if (lookBefore !== 'notes') { await bookButton.click(); await wait(400); await h.locator(`[data-look-pick="${lookBefore}"]`).click().catch(() => h.keyboard.press('Escape')); await wait(800) }

  // Frames of the other surfaces this changed: Gems' bar (no "New folder"), Settings > Backups.
  await c.go('nuggets')
  await shot('gems')
  // Where your gems came from (the owner, 22 Dec: "record where they came from e.g pdf? and even deeper which pdfs/sources"):
  // the ring's parts add up to all of them; a part pressed opens, down to one book and the lines kept from it, as many as
  // its row said; and the words over the ring go back.
  {
    const ring = h.locator('[data-page="nuggets"] [data-kept-ring]')
    await ring.locator('[data-kept-row]').first().waitFor()
    const all = await ring.evaluate((one) => ({ rows: [...one.querySelectorAll('[data-kept-row] em')].map((n) => Number(n.innerText.replace(/,/g, ''))), whole: Number(one.querySelector('.mf-kept-mid b').innerText.replace(/,/g, '')), page: Number((/([\d,]+) gems/.exec(one.closest('[data-page]').innerText)?.[1] ?? '').replace(/,/g, '')) }))
    check('Gems: the places your gems came from add up to all of them, the number the page says', all.rows.length > 1 && all.rows.reduce((sum, n) => sum + n, 0) === all.whole && all.whole === all.page, JSON.stringify(all))
    let said = 0
    for (let i = 0; i < 5 && !(await ring.locator('[data-kept-gem]').count()); i++) {
      const row = ring.locator('button[data-kept-row]').first()
      said = Number((await row.locator('em').innerText()).replace(/,/g, ''))
      await row.click(); await wait(800)
    }
    const deep = await ring.evaluate((one) => ({ ways: one.querySelectorAll('[data-kept-way]').length, gems: [...one.querySelectorAll('[data-kept-gem]')].map((each) => each.innerText.trim().length), more: Number(/Show (\d+) more/.exec(one.innerText)?.[1] ?? 0), hidden: Number(/(\d+) private/.exec(one.innerText)?.[1] ?? 0) }))
    check('Gems: a place opened down to its own lines, as many as its row said', deep.ways > 2 && deep.gems.length > 0 && deep.gems.every((n) => n > 0) && (deep.gems.length + deep.more + deep.hidden === said || deep.more === 20), JSON.stringify({ said, ...deep }))
    await shot('gems-ring-open')
    await ring.locator('[data-kept-way="0"]').click(); await wait(800)
    check('Gems: the words over the ring go back to all of them', (await ring.locator('[data-kept-way]').count()) === 1 && (await ring.locator('[data-kept-row]').count()) === all.rows.length)
  }
  // A gem kept in a Writing folder stays on Gems among the rest, naming that folder at the row's right: the gem filed in
  // “Wisdom” above, as a person files one (Gems' newest, at the top; the example book lays none down in a folder).
  if (!aGem) notInBook('a gem to file in “Wisdom”')
  else {
    const oldGem = aGem
    // Gems stands grouped by kind, a long list drawn only near the screen: the person scrolls down to the gem they filed.
    const pane = await h.locator('[data-page="nuggets"]').first().boundingBox()
    if (pane) await h.mouse.move(pane.x + pane.width / 2, pane.y + pane.height / 2)
    for (let i = 0; i < 40 && !(await h.locator(`[data-page="nuggets"] button[data-row][data-id="${oldGem}"]`).count()); i++) { await h.mouse.wheel(0, 300); await wait(150) }
    await h.locator(`[data-page="nuggets"] button[data-row][data-id="${oldGem}"]`).first().scrollIntoViewIfNeeded().catch(() => {}); await wait(400)
    check('a gem in a Writing folder stays on Gems, its folder named on its row', await until(async () => (await h.locator(`[data-page="nuggets"] [data-id="${oldGem}"] [data-row-folder]`).count()) === 1), String(oldGem))
    // The label sits at the row's right edge, centred on the row, one line; Display › "Show folder" off hides it, and
    // nothing else on the row moves.
    const label = () => h.evaluate((id) => {
      const row = document.querySelector(`[data-page="nuggets"] button[data-row][data-id="${id}"]`)
      const end = row?.querySelector('[data-row-end]')
      const title = row?.querySelector('.private-text')
      if (!row) return null
      const r = row.getBoundingClientRect(), e = end?.getBoundingClientRect(), t = title?.getBoundingClientRect()
      return { shown: !!end, right: e ? Math.round(r.right - e.right) : null, centre: e ? Math.round(Math.abs((e.top + e.bottom) / 2 - (r.top + r.bottom) / 2)) : null, lines: e ? Math.round(e.height) : null, title: t ? [Math.round(t.left), Math.round(t.top)] : null }
    }, oldGem)
    const at = await label()
    check('its folder label sits at the row\'s right edge, centred, on one line', at?.shown && at.right <= 24 && at.centre <= 2 && at.lines <= 20, JSON.stringify(at))
    if (shots) for (const look of ['light', 'dark']) { await c.look(look); await wait(300); await h.screenshot({ path: `${shots}/folders-row-end-${look}.png` }) }
    await c.look('light')
    await h.keyboard.press('f'); await wait(500)
    await h.locator('[data-show-folder]').click(); await wait(400)
    await h.keyboard.press('Escape'); await wait(300)
    const off = await label()
    check('Display › "Show folder" off hides it, the title where it was', off && !off.shown && JSON.stringify(off.title) === JSON.stringify(at?.title), JSON.stringify(off))
    if (shots) await h.screenshot({ path: `${shots}/folders-row-end-off.png` })
    await h.keyboard.press('f'); await wait(500)
    await h.locator('[data-show-folder]').click(); await wait(400)
    await h.keyboard.press('Escape'); await wait(300)
    check('and on again shows it', (await label())?.shown === true)
  }
  // Cards in your own words are in Review, not Gems; a gem that asks a question shows it over its words (the owner, 16 Dec:
  // "how is this a gem?", the red pill's answer alone in Gems).
  await wait(800)
  const gemNames = await h.locator('[data-page="nuggets"] button[data-row]').allInnerTexts()
  check('Gems holds no study card of your own words (the red pill is in Review only)', gemNames.length > 0 && !gemNames.some((one) => /Red pill or blue pill|Newton's third law/.test(one)), String(gemNames.length))
  if (OWNER && !(await c.v('gems')).some((one) => /^Petrichor/.test(one.title))) notInBook('Petrichor, a gem that asks a question')
  else {
    // Petrichor, a term kept as a gem, found by its name.
    const words = null
    // Found as a person finds a gem by name: ⌘K, its name, Enter.
    await h.keyboard.press('Meta+k'); await wait(500)
    await h.keyboard.type('Petrichor'); await wait(1200)
    await h.keyboard.press('Enter'); await wait(1800)
    const reached = true
    const asked = await h.locator('[data-card-question]').first().innerText().catch(() => '')
    check('a gem that asks a question shows it over its words', /Petrichor/.test(asked) && /Asks/.test(asked), JSON.stringify({ reached, asked, words: words?.id, side: await h.evaluate(() => [...document.querySelectorAll('aside [data-side-folder], aside [data-folder-open]')].map((one) => one.getAttribute('data-folder-name')).join(', ')), page: await h.evaluate(() => [...document.querySelectorAll('[data-page]')].map((one) => one.getAttribute('data-page')).join(' ')) }))
  }
  // Words is gone: its terms are Gems' Terms (kept things, 19 Dec). A power user on keys: ⌘K, "Go to Gems: Terms", ↵ opens
  // Gems with its Kind filter on Term, every row a term; the filter's chip comes off like any other.
  {
    await h.keyboard.press('Meta+k'); await wait(500)
    await h.keyboard.type('Go to Gems: Terms'); await wait(900)
    await h.keyboard.press('Enter'); await wait(1500)
    const kinds = new Map((await c.v('gems')).map((one) => [one.id, one.kind]))
    const shown = async () => h.$$eval('[data-page="nuggets"] button[data-row][data-id]', (all) => all.map((one) => one.getAttribute('data-id')))
    const terms = await until(async () => { const ids = await shown(); return ids.length && ids.every((id) => kinds.get(id) === 'word') ? ids : null })
    check('⌘K "Go to Gems: Terms" opens Gems showing terms only', !!terms && (!OWNER || terms.length > 0), JSON.stringify((await shown()).slice(0, 6).map((id) => kinds.get(id))))
    check('and the sidebar holds no Words page', (await h.locator('aside [data-side-row][aria-label="Words"]').count()) === 0)
    await shot('gems-terms')
    // Taken off as a person does: a click on the one chip on, Term (the filters' × clear stands only with two or more on).
    await h.locator('[data-page="nuggets"] [data-filter-chips] button[aria-pressed="true"]', { hasText: /^\s*Term/ }).first().click().catch(() => {}); await wait(600)
    check('clearing the filter shows every kind again', await until(async () => (await shown()).some((id) => kinds.get(id) !== 'word')))
  }
  await c.go('settings')
  await h.getByRole('button', { name: 'Import and backups' }).first().click().catch(() => h.getByText('Import and backups').first().click())
  await wait(500)
  await shot('settings-backups')
  // Last, as they change how the sidebar is drawn: quick changes in the sidebar's menu (the owner, 16 Dec).
  await c.go('articles'); await wait(800)
  // To the foot of the list first, by the wheel: a long List has its empty room only there.
  // The list where it stands now: measured at the start, its box was the sidebar of 1,300 steps ago, and the wheel
  // turned over whatever lay there since.
  const sideNow = await sideList.boundingBox().catch(() => null)
  if (sideNow) {
    await h.mouse.move(sideNow.x + sideNow.width / 2, sideNow.y + sideNow.height / 2)
    for (let i = 0; i < 40 && (await sideList.evaluate((one) => one.scrollTop + one.clientHeight < one.scrollHeight - 1)); i++) { await h.mouse.wheel(0, 600); await wait(120) }
    await wait(400)
  }
  const menuAt = await h.evaluate(() => {
    const list = document.querySelector('aside [data-menu-room][data-row-drop="sidebar"]')
    if (!list) return { why: 'no sidebar list' }
    const box = list.getBoundingClientRect()
    const rows = [...list.querySelectorAll('[data-side-row], [data-side-section]')].map((one) => one.getBoundingClientRect()).filter((one) => one.height > 0)
    const below = Math.max(box.top, ...rows.map((one) => one.bottom))
    // At least a row's gap of room: the list's own foot under its last row (12px, more at a larger app size).
    if (box.bottom - below < 8) return { why: `no empty space under the rows (${Math.round(box.bottom - below)} px; the list scrolled ${Math.round(list.scrollTop)} of ${Math.round(list.scrollHeight - list.clientHeight)} px, on ${[...document.querySelectorAll('[data-page]')].filter((one) => one.getBoundingClientRect().height > 0).map((one) => one.getAttribute('data-page')).join(', ')})` }
    const x = box.left + box.width / 2
    const y = below + (box.bottom - below) / 2
    const hit = document.elementFromPoint(x, y)
    return !hit || !list.contains(hit) ? { why: `the foot is covered by ${hit?.tagName ?? 'nothing'}` } : hit.closest('[data-side-row], [data-side-section]') ? { why: 'the empty space is under a row' } : { x, y }
  })
  if (menuAt.x === undefined) check('the sidebar\'s menu stays open through quick changes: each two-way pick, picked and picked back', false, menuAt.why)
  else {
  // Quick changes in a row: each two-way pick (Writing as, Sidebar look, Sidebar style) keeps the menu open, and
  // picked back the sidebar is as it was (the owner, 16 Dec: "why does it close after making quick edits").
  await h.mouse.click(menuAt.x, menuAt.y, { button: 'right' }); await wait(300)
  const stays = []
  for (const row of await h.locator('[data-slot="context-menu-content"] [data-menu-pair]').evaluateAll((all) => all.map((one) => one.getAttribute('data-menu-pair')))) {
    for (const round of [0, 1]) {
      const pick = h.locator(`[data-slot="context-menu-content"] [data-menu-pair="${row}"] [data-pair-pick][aria-checked="false"]`).first()
      if (!(await pick.count())) { stays.push(`${row}: no menu`); break }
      await pick.click(); await wait(700)
      stays.push(`${row} ${round}: ${await h.locator('[data-slot="context-menu-content"]').count() ? 'open' : 'closed'}`)
    }
  }
  check('the sidebar\'s menu stays open through quick changes: each two-way pick, picked and picked back', stays.length >= 4 && stays.every((one) => one.endsWith('open')), stays.join(', '))
  await h.keyboard.press('Escape')
  await wait(250)
  }
  // Switching tabs, the tab picked is laid out at its full width at once and its shape glides there by a transform, so
  // the glide plays on even while the page it opens is being built (the owner, 18 Dec: "when i switch tabs, i watch the
  // tab pill slowly expanding"; 16 Dec: "the morph ... is glitchy"). A width glided on the page's own thread stood still
  // while the page was built, then lurched. As a person has it: tabs with names of different lengths, the one picked on
  // the book's longest note (the heaviest page to build), and every frame for 600 ms after the click.
  {
    const longest = await h.evaluate(async () => {
      let best = null
      for (const one of (await window.api.captures.list()).filter((one) => !one.archivedAt).slice(0, 300)) {
        const size = (await window.api.captures.getRaw(one.id))?.body?.length ?? 0
        if (!best || size > best.size) best = { id: one.id, size }
      }
      return best
    })
    await h.keyboard.press('Meta+t'); await wait(800)
    if (longest) await c.send('capture', longest.id)
    await wait(1500)
    const key = await h.evaluate(() => document.querySelector('[data-tabs] [data-tab-on]')?.getAttribute('data-tab') ?? '')
    await h.keyboard.press('Meta+t'); await wait(800); await c.go('settings'); await wait(1200)
    const other = h.locator(`[data-tabs] [data-tab="${key}"] button[role="tab"]`).first()
    await h.evaluate((key) => {
      const frames = (window.__tw = { before: 0, frames: [] })
      const t0 = performance.now()
      let clicked = 0
      addEventListener('pointerdown', () => (clicked = performance.now()), { capture: true, once: true })
      const moving = (one) => one.getAnimations({ subtree: true }).some((run) => run.playState === 'running' && (run.effect?.getKeyframes?.() ?? []).some((frame) => frame.transform && frame.transform !== 'none'))
      const tick = () => {
        const one = document.querySelector(`[data-tabs] [data-tab="${CSS.escape(key)}"]`)
        if (one && !clicked) frames.before = one.getBoundingClientRect().width
        if (one && clicked) frames.frames.push({
          t: Math.round(performance.now() - clicked),
          on: one.hasAttribute('data-tab-on'),
          w: +one.getBoundingClientRect().width.toFixed(1),
          moving: moving(one),
          // Any tab whose width, least or most width is still being glided on the page's thread.
          sized: [...document.querySelectorAll('[data-tabs] [data-tab]')].flatMap((tab) => tab.getAnimations().filter((run) => run.playState === 'running' && /^(min-|max-)?width$/.test(run.transitionProperty ?? '')).map((run) => `${tab.dataset.dragTitle}: ${run.transitionProperty}`))
        })
        if ((!clicked || performance.now() - clicked < 600) && performance.now() - t0 < 5000) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, key)
    // Diagnostic, not a check (one-note, 18 Dec: the tab was as wide before the click as after): the tabs before it.
    console.log('tabs before the switch:', key, await h.evaluate(() => [...document.querySelectorAll('[data-tabs] [data-tab]')].map((tab) => `${tab.getAttribute('data-tab')}${tab.hasAttribute('data-tab-on') ? ' (on)' : ''} ${Math.round(tab.getBoundingClientRect().width)}`)))
    await other.click(); await wait(1200)
    const { before, frames } = await h.evaluate(() => window.__tw)
    const final = await other.evaluate((one) => +one.closest('[data-tab]').getBoundingClientRect().width.toFixed(1))
    const first = frames.findIndex((one) => one.on)
    const told = JSON.stringify({ note: longest, before, final, frames: frames.slice(0, 14) })
    // In a window with room for every tab at its full width (the owner's, 1890px), the picked one does not grow: nothing
    // to widen or glide, and the walk only asks that it stands as it will (r20 +owner: 219.6 before, in every frame and
    // after). In the sandbox's narrower window it grows, and must.
    const grows = Math.abs(before - final) > 4
    check('switching tabs: the tab picked stands at its full width in the first frame it is open, never widening frame by frame', key && (grows || OWNER) && first >= 0 && Math.abs(frames[first].w - final) <= 1, told)
    check('switching tabs: the picked tab\'s shape glides by a transform in its first 180 ms, while its page is built', first >= 0 && (!grows ? OWNER : frames.some((one) => one.t <= frames[first].t + 180 && one.moving)), told)
    check('switching tabs: no tab glides its width, least width or most width on the page\'s own thread', frames.length > 0 && frames.every((one) => !one.sized.length), JSON.stringify([...new Set(frames.flatMap((one) => one.sized))]))
  }
  // A folder's own page shows the folders inside it, even with the sidebar's tree beside it (the owner, 16 Dec: "if a
  // folder has folders, i should see them in their page").
  {
    // As the owner has it: the sidebar's Notes look, Writing as its List, picked from the book menu and the List's own
    // right-click as a person picks them; there a folder's row opens its page.
    if (!(await h.locator('aside [data-folder-open]').count())) {
      await h.locator('aside button:has([data-sidebar-book-name])').first().click(); await wait(400)
      await h.locator('[data-look-pick="notes"]').click().catch(() => {}); await wait(900)
      if (await h.locator('[role="menu"]').count()) { await h.keyboard.press('Escape'); await wait(300) }
      const panel = h.locator('aside [data-side-tab-tree]').first()
      await panel.evaluate((el) => el.scrollIntoView({ block: 'end' })).catch(() => {}); await wait(400)
      const pbox = await panel.boundingBox().catch(() => null)
      if (pbox) await h.mouse.click(pbox.x + pbox.width / 2, pbox.y + pbox.height - 8, { button: 'right' })
      await wait(400)
      await h.locator('[data-menu-pair="Writing as"] [data-pair-pick="List"]').click().catch(() => {}); await wait(1000)
      if (await h.locator('[data-slot="context-menu-content"]').count()) { await h.keyboard.press('Escape'); await wait(300) }
    }
    const every = await c.v('folders')
    const holder = every.find((one) => !one.archived && every.some((kid) => kid.parent === one.id && !kid.archived))
    const kid = holder && every.find((one) => one.parent === holder.id && !one.archived)
    const row = holder && h.locator(`aside [data-folder-open="${holder.id}"], aside [data-side-folder="${holder.id}"]`).first()
    if (row && (await row.count())) { await row.scrollIntoViewIfNeeded().catch(() => {}); await row.click(); await wait(1200) }
    const onPage = kid ? await h.locator(`[data-page] [data-folder-name="${kid.name}"]`).evaluateAll((all) => all.filter((one) => !one.closest('aside') && one.getClientRects().length).length) : 0
    check('a folder\'s page lists the folders inside it, beside the sidebar\'s tree too', onPage > 0, JSON.stringify({ holder: holder?.name, kid: kid?.name, onPage }))
  }
  // A note opened from its folder's page comes in at its own width: one with the "Margin" look drew without its column
  // first, then glided wider and moved its words over (the owner, 16 Dec: "why do i keep watching pages expand after
  // opening them"). Every frame from the first it is seen: one width, one left edge for its words.
  {
    const row = h.locator('[data-page] [data-id]').filter({ hasText: /^The Rosetta Stone/ }).first()
    if (await row.count()) {
      await h.evaluate(() => {
        // Read for a second from the first frame it is seen, however long a busy Mac takes to open it.
        const seen = []; const t0 = performance.now(); let from = 0
        window.__opened = new Promise((done) => {
        const tick = () => {
          const pm = [...document.querySelectorAll('.ProseMirror')].find((one) => one.textContent.includes('three scripts'))
          let shown = !!pm
          for (let at = pm; at && shown; at = at.parentElement) { const c = getComputedStyle(at); if (c.visibility === 'hidden' || Number(c.opacity) < 0.05) shown = false }
          if (shown) { const r = pm.getBoundingClientRect(), p = pm.querySelector('p').getBoundingClientRect(); from ||= performance.now(); seen.push(`${Math.round(r.width)}@${Math.round(p.left)}`) }
          if (from ? performance.now() - from < 1000 : performance.now() - t0 < 8000) requestAnimationFrame(tick)
          else done(seen)
        }
        requestAnimationFrame(tick)
        })
      })
      await row.click()
      const frames = await h.evaluate(() => window.__opened)
      check('a note opened from its folder comes in at its own width, never widening or moving its words once seen', frames.length > 3 && new Set(frames).size === 1, JSON.stringify([...new Set(frames)]))
    } else if (OWNER) notInBook('the Rosetta Stone note in its folder')
    else check('a note opened from its folder comes in at its own width, never widening or moving its words once seen', false, 'no Rosetta row on the folder page')
  }
  // Scrolled down the Inbox's list beside a note, its round ↓ and its "Top" stand on one line at one size (the owner,
  // 17 Dec: "does this look right to you", "Top" set higher and bigger beside the ↓).
  {
    // Wide enough for the list to stay beside the note, as the owner's window is.
    await c.size(1500, 900); await h.waitForTimeout(600)
    await c.go('inbox'); await h.waitForTimeout(1500)
    // The Inbox's own list, not the sidebar's.
    await h.evaluate(() => [...document.querySelectorAll('[data-more-room]')].find((b) => !b.closest('aside') && b.querySelector('button[data-id]'))?.setAttribute('data-probe-list', ''))
    await h.locator('[data-probe-list] button[data-id]').nth(2).click(); await h.waitForTimeout(2000)
    const list = await h.evaluate(() => { const r = [...document.querySelectorAll('[data-more-room]')].find((b) => !b.closest('aside') && b.scrollHeight > b.clientHeight + 50)?.getBoundingClientRect(); return r && { x: r.x, y: r.y, width: r.width, height: r.height } })
    await h.mouse.move(list.x + list.width / 2, list.y + list.height / 2)
    // A little at a time until both stand: a shorter list (the owner's Inbox, 42 notes in folded groups) reached its end
    // in three long turns, where the ↓ rightly goes (18 Dec, +owner).
    const footOf = () => h.evaluate(() => {
      const box = (label) => { const one = [...document.querySelectorAll(`button[aria-label="${label}"]`)].find((b) => !b.closest('aside')); if (!one) return null; const r = one.getBoundingClientRect(); return { bottom: Math.round(r.bottom), height: Math.round(r.height) } }
      return { down: box('More below'), top: box('Back to top') }
    })
    let feet = await footOf()
    // The ↓'s own place is never let go while it stands: each row the list measured let it go until the next frame (22 Dec).
    await h.evaluate(() => {
      const card = document.querySelector('[data-probe-list]').closest('[data-pane-card]'), foot = card.querySelector(':scope > [data-pane-foot]')
      window.__letGo = { told: 0, bare: 0 }
      new MutationObserver(() => { window.__letGo.told++; if (!foot.style.getPropertyValue('--mf-hole-at') && card.querySelector('[data-more-below] button')) window.__letGo.bare++ }).observe(foot, { attributes: true, attributeFilter: ['style'] })
    })
    for (let turn = 0; turn < 12 && !(feet.down && feet.top); turn++) { await h.mouse.wheel(0, 300); await h.waitForTimeout(500); feet = await footOf() }
    check('the list\'s ↓ and "Top" stand on one line at one size', !!feet.down && !!feet.top && Math.abs(feet.down.bottom - feet.top.bottom) <= 1 && feet.down.height === feet.top.height, JSON.stringify(feet))
    // Sharp over the pane's soft foot, as "Top" and "New" are: the foot leaves out the ↓'s place (the owner, 18 Dec:
    // "one is being covered by the blur").
    const clear = await h.evaluate(() => {
      const down = [...document.querySelectorAll('button[aria-label="More below"]')].find((b) => !b.closest('aside'))
      const foot = down?.closest('[data-pane-card]')?.querySelector(':scope > [data-pane-foot]')
      if (!down || !foot) return { down: !!down, foot: !!foot }
      const s = getComputedStyle(foot), f = foot.getBoundingClientRect(), r = down.getBoundingClientRect()
      const [x, y] = (s.getPropertyValue('--mf-hole-at') || '').split(' ').map(parseFloat), [w, hgt] = (s.getPropertyValue('--mf-hole-size') || '').split(' ').map(parseFloat)
      const hole = isNaN(x) ? null : { left: f.left + x, top: f.top + y, right: f.left + x + w, bottom: f.top + y + hgt }
      return { hole, down: { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) }, downs: document.querySelectorAll('button[aria-label="More below"]').length,
        // What else floats at the foot, to name what the hole was cut for when the ↓ is left out of it.
        floats: [...document.querySelectorAll('button[aria-label="More below"], button[aria-label="Back to top"], [data-word-count]')].filter((one) => !one.closest('aside')).map((one) => { const b = one.getBoundingClientRect(); return `${one.getAttribute('aria-label') ?? 'count'} ${Math.round(b.left)}-${Math.round(b.right)}@${Math.round(b.top)} ${getComputedStyle(one).opacity} ${one.closest('[data-pane-card]') === down.closest('[data-pane-card]') ? 'same card' : 'other card'}` }), inside: !!hole && r.left >= hole.left - 1 && r.right <= hole.right + 1 && r.top >= hole.top - 1 && r.bottom <= hole.bottom + 1 }
    })
    const letGo = await h.evaluate(() => window.__letGo)
    check('the list\'s ↓ stands sharp over the pane\'s soft foot, its place left out of the blur the whole way down', clear.inside === true && letGo.bare === 0, JSON.stringify({ ...clear, letGo }))
    // Each place left out is its button's own: "Top" beside the ↓ left every word between the two sharp; and a page left
    // with its ↓ showing left the hole behind, so the Journal's foot had four sharp letters in it ("s bef", 22 Dec).
    const holes = () => h.evaluate(() => {
      const card = [...document.querySelectorAll('[data-pane-card]')].find((one) => one.checkVisibility())
      const foot = card.querySelector(':scope > [data-pane-foot]'), s = getComputedStyle(foot), f = foot.getBoundingClientRect()
      const cut = ['--mf-hole', '--mf-hole-two'].map((name) => ({ at: s.getPropertyValue(`${name}-at`).split(' ').map(parseFloat), size: s.getPropertyValue(`${name}-size`).split(' ').map(parseFloat) }))
        .filter((one) => one.size[0] > 0).map((one) => ({ left: Math.round(f.left + one.at[0]), right: Math.round(f.left + one.at[0] + one.size[0]) }))
      const stands = [...card.querySelectorAll('button[aria-label="More below"], button[aria-label="Back to top"], [data-word-count]')].map((one) => one.getBoundingClientRect()).filter((one) => one.width && one.bottom > f.top)
      return { cut, stray: cut.filter((one) => !stands.some((b) => Math.abs(b.left - one.left) <= 10 && Math.abs(b.right - one.right) <= 10)) }
    })
    const beside = await holes()
    // Back at the top, "Top" is gone, and its place in the soft foot with it (22 Dec: its way out cut the place again).
    for (let turn = 0; turn < 30 && (await footOf()).top; turn++) { await h.mouse.wheel(0, -1200); await h.waitForTimeout(150) }
    await h.waitForTimeout(700)
    const up = await holes()
    await c.go('today'); await h.waitForTimeout(1400)
    const after = await holes()
    check('the pane\'s foot leaves out each floating button and nothing between them, nor where one stood before it went',
      beside.cut.length >= 1 && beside.stray.length === 0 && up.stray.length === 0 && after.stray.length === 0, JSON.stringify({ beside, up, after }))
    // Gems' ↓ rises in: its place is cut where it comes to rest from the first, never where its rise has it, which left
    // a slice of the words under it sharp until it had come (22 Dec). What moves takes ten times as long, so the place is told on the way.
    await h.evaluate(() => {
      window.__cuts = []
      const own = Element.prototype.animate
      window.__quick = () => { Element.prototype.animate = own; for (const one of document.getAnimations()) try { one.finish() } catch { /* one that never ends */ } }
      Element.prototype.animate = function (frames, how) { return own.call(this, frames, typeof how === 'number' ? how * 10 : { ...how, duration: (how?.duration ?? 0) * 10 }) }
      new MutationObserver((all) => {
        for (const { target: foot } of all) {
          const px = (name) => foot.style.getPropertyValue(name).split(' ').map(parseFloat)
          if (foot.matches('[data-pane-foot]') && px('--mf-hole-size')[1]) window.__cuts.push(Math.round(foot.getBoundingClientRect().top + px('--mf-hole-at')[1] + px('--mf-hole-size')[1]))
        }
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] })
    })
    await c.go('nuggets'); await h.waitForTimeout(600)
    await h.evaluate(() => window.__quick()); await h.waitForTimeout(400)
    const rise = await h.evaluate(() => ({ cuts: window.__cuts, rests: Math.round([...document.querySelectorAll('[data-pane-card] [data-more-below="true"]')].find((one) => one.checkVisibility())?.getBoundingClientRect().bottom ?? 0) }))
    check('a ↓ that rises in has its place cut where it comes to rest, from the first', rise.rests > 0 && rise.cuts.length > 0 && rise.cuts.every((one) => Math.abs(one - rise.rests) <= 1), JSON.stringify(rise))
    // The window made wide and narrow again: the ↓ is over the middle of the page in every frame drawn, never a frame
    // behind it (22 Dec: half of what the window gained off, 325px, until the next). Read once each frame is drawn.
    await h.evaluate(() => {
      window.__off = []
      const seen = (sel) => [...document.querySelectorAll(sel)].find((one) => one.checkVisibility())?.getBoundingClientRect()
      const read = () => {
        if (!window.__off) return
        const down = seen('[data-pane-card] [data-more-below="true"]'), page = seen('[data-pane-card] [data-page-scroll] .page-column')
        if (down && page) window.__off.push([innerWidth, Math.round(down.left + down.width / 2 - page.left - page.width / 2)])
      }
      const drawn = new MessageChannel()
      drawn.port1.onmessage = read
      const each = () => { if (!window.__off) return; drawn.port2.postMessage(0); requestAnimationFrame(each) }
      each()
    })
    await c.size(1700, 1000); await c.size(1180, 800)
    const off = await h.evaluate(() => { const all = window.__off; window.__off = null; return all })
    check('the ↓ keeps to the middle of its page in every frame of a window made wide and narrow',
      new Set(off.map(([wide]) => wide)).size >= 2 && off.every(([, by]) => Math.abs(by) <= 1), JSON.stringify(off.filter(([, by], n) => Math.abs(by) > 1 || !n).slice(0, 6)))
  }

  // Gems is a view of every gem (kept things, 19 Dec: "gems is a view of every remembered note"). An everyday user opens
  // Gems: its gems stand under their kinds to start (Notes, Quotes, Terms, Passages, Links), never in folders. Display ›
  // Grouping › "Your groups" shows the groups they made instead: the sandbox's "Lines from books" (six gems), its gems
  // in it. Writing's right-click shows the app-kept Passages folder, muted, and hides it again.
  {
    await c.size(1180, 800); await wait(400)
    await c.go('nuggets'); await wait(1200)
    // A long list is drawn only near the screen: read as a person reads it, scrolled from its top towards its end.
    const pane = await h.locator('[data-page="nuggets"]').first().boundingBox()
    if (pane) await h.mouse.move(pane.x + pane.width / 2, pane.y + pane.height / 2)
    const seen = new Set()
    for (let i = 0; i < 40; i++) {
      for (const one of (await h.locator('[data-page="nuggets"]').first().innerText().catch(() => '')).split('\n')) seen.add(one.trim())
      if ([...seen].some((one) => /^Terms \d/.test(one))) break
      await h.mouse.wheel(0, 400); await wait(150)
    }
    check('Gems groups its gems by kind to start, Quotes and Terms each under its own head', [...seen].some((one) => /^Quotes \d/.test(one)) && [...seen].some((one) => /^Terms \d/.test(one)), [...seen].filter((one) => /^(Notes|Quotes|Terms|Passages|Links) \d/.test(one)).join(' | '))
    // Back up as a person goes back up a long list: its "Back to top", then the page's own bar is on show again.
    const toTop = h.locator('[data-page="nuggets"] button[aria-label="Back to top"]').first()
    if (await toTop.isVisible().catch(() => false)) await toTop.click()
    // Display, as a person reaches it: Gems' ⋯ holds nothing else, so one press opens it, never a menu of one line
    // (22 Dec), and a second press shuts it.
    const fitMore = h.locator('[data-page="nuggets"] [data-fit-more]').first()
    await until(() => fitMore.isVisible())
    const panels = () => h.evaluate(() => ({ menu: document.querySelectorAll('[data-fit-menu]').length, display: [...document.querySelectorAll('[data-slot="popover-content"] [data-panel-row]')].length }))
    const openDisplay = async () => { await fitMore.click(); await wait(500) }
    await openDisplay()
    const once = await panels()
    await openDisplay()
    const twice = await panels()
    check('Gems’ ⋯ opens Display at one press, with no menu of one line between, and a second press shuts it', once.menu === 0 && once.display > 0 && twice.menu === 0 && twice.display === 0, JSON.stringify({ once, twice }))
    check('and draws no folder of its own', (await h.locator('[data-page="nuggets"] [data-folder-open]').count()) === 0)
    const lines = (await c.v('groups', 'nugget')).find((one) => one.name === 'Lines from books')
    if (OWNER && !lines) notInBook('the example book\'s “Lines from books” group of gems')
    else {
      check('the sandbox lays "Lines from books" down as a group of six gems', lines?.members?.length === 6, JSON.stringify(lines ? { id: lines.id, members: lines.members?.length } : null))
      // Display › Grouping › "Your groups", as a person picks it.
      await openDisplay(); await wait(500)
      await h.locator('[data-panel-row]', { hasText: 'Grouping' }).locator('button').first().click(); await wait(400)
      await h.locator('[data-slot="dropdown-menu-content"] [role^="menuitem"]', { hasText: 'Your groups' }).first().click(); await wait(400)
      await h.keyboard.press('Escape'); await wait(300)
      if (await h.locator('[data-slot="dropdown-menu-content"]').count()) { await h.keyboard.press('Escape'); await wait(300) }
      const block = h.locator(`[data-page="nuggets"] [data-group-block="${lines?.id}"]`)
      check('"Your groups" shows "Lines from books" as a group on Gems', await until(async () => (await block.count()) === 1))
      const inside = await block.first().evaluate((one) => [...one.parentElement.querySelectorAll('[data-row][data-id]')].map((row) => row.getAttribute('data-id'))).catch(() => [])
      check('holding its gems', lines?.members?.length > 0 && lines.members.every((id) => inside.includes(id)), JSON.stringify({ members: lines?.members?.length, inside: inside.length }))
      await shot('gems-your-groups')
      // Writing owns the sidebar (the owner, 21 Dec: "every other page leaves the sidebar to writing except for gems"):
      // on Gems it stands as it does on Tasks, in both looks, and the groups are the page's alone.
      const sideStands = () => h.evaluate(() => [...document.querySelectorAll('aside :is([data-side-folder], [data-side-thing], [data-folder-open], button[data-row][data-id])')]
        .filter((row) => row.checkVisibility() && !row.closest('[inert]')).map((row) => row.dataset.sideFolder ?? row.dataset.sideThing ?? row.dataset.folderOpen ?? row.dataset.id).join())
      // Both looks, switched as a person does, from the book's menu at the sidebar's foot; the one they had put back after.
      const pickLook = async (look) => {
        await h.locator('aside button:has([data-sidebar-book-name])').first().click(); await wait(400)
        await h.locator(`[data-look-pick="${look}"]`).click(); await wait(700)
        if (await h.locator('[role="menu"]').count()) { await h.keyboard.press('Escape'); await wait(300) }
      }
      const lookWas = (await c.v('settings')).sidebarLook ?? 'haligtree'
      for (const look of [lookWas === 'notes' ? 'haligtree' : 'notes', lookWas]) {
        await pickLook(look)
        await c.go('today'); await wait(700)
        const onTasks = await sideStands()
        await c.go('nuggets'); await wait(700)
        const onGems = await sideStands()
        check(`${look}: on Gems the sidebar is Writing's, row for row as on Tasks`, onTasks.length > 0 && onGems === onTasks, `${onTasks.split(',').length} rows on Tasks, ${onGems ? onGems.split(',').length : 0} on Gems`)
      }
      // A task let go nowhere: lifted whole, its tick with its words, and a folder it cannot go in stays dark and says nothing.
      await c.go('today'); await wait(700)
      const task = await h.locator('[data-page="today"] [data-task-row] [data-row]').first().boundingBox()
      const over = await h.locator('aside [data-keep-drop]:not([data-keep-drop="none"])').filter({ visible: true }).first().boundingBox()
      await h.mouse.move(task.x + 60, task.y + 12); await h.mouse.down()
      await h.mouse.move(task.x + 30, task.y + 12, { steps: 6 }); await h.mouse.move(over.x + 60, over.y + over.height / 2, { steps: 20 }); await wait(400)
      const hand = await h.evaluate(() => ({ tick: !!document.querySelector('[data-split-card] [data-card-face] [data-task-tick]'), said: document.querySelector('[data-split-card] [data-drag-label]')?.textContent ?? '', lit: document.querySelectorAll('[data-queue-hot]').length }))
      await h.keyboard.press('Escape'); await h.mouse.up(); await wait(600)
      check('a task carried over a folder: its whole row in the hand, the folder dark and nothing said', hand.tick && !hand.said && hand.lit === 0, JSON.stringify(hand))
      await c.go('nuggets'); await wait(700)
      // The same menu's “Side”, across and back: the tabs keep their width (22 Dec: they were gone until the window was resized).
      const tabWide = () => h.evaluate(() => Math.round(document.querySelector('[data-tab-row] [data-tab]')?.getBoundingClientRect().width ?? 0))
      const tabWas = await tabWide()
      const tabOn = {}
      const sideWas = (await c.v('settings')).sidebarSide ?? 'left'
      for (const side of [sideWas === 'right' ? 'left' : 'right', sideWas]) {
        await h.locator('aside button:has([data-sidebar-book-name])').first().click(); await wait(400)
        await h.locator(`[data-side-pick="${side}"]`).click(); await wait(900)
        tabOn[side] = await tabWide()
      }
      check('the sidebar moved to the other side and back: the tab over the page keeps its width', tabWas > 60 && Math.abs(tabOn.right - tabWas) <= 4 && Math.abs(tabOn.left - tabWas) <= 4, JSON.stringify({ tabWas, ...tabOn }))
      // Back to Kind for the rest of the walk, the way it was picked.
      await openDisplay(); await wait(500)
      await h.locator('[data-panel-row]', { hasText: 'Grouping' }).locator('button').first().click(); await wait(400)
      await h.locator('[data-slot="dropdown-menu-content"] [role^="menuitem"]', { hasText: /^Kind/ }).first().click(); await wait(400)
      await h.keyboard.press('Escape'); await wait(300)
      if (await h.locator('[data-slot="dropdown-menu-content"]').count()) { await h.keyboard.press('Escape'); await wait(300) }
      check('Kind again: no group drawn', await until(async () => (await h.locator(`[data-page="nuggets"] [data-group-block]`).count()) === 0))
    }
    // The Passages folder: hidden from Writing until its menu shows it (kept-things.ts makes it with the first passage).
    const passages = (await c.v('settings')).passagesFolder
    if (!passages) console.log('(no passage kept in this book yet, so no Passages folder: the "Show Passages" step is skipped)')
    else {
      await c.go('articles'); await wait(1000)
      // "Show Passages" is in the right-click of the sidebar's Writing room (home.tsx `spaceMenu`), under the look the
      // part is in (Notes first, since its List part), and on Writing's page's own "…": right-clicked in the room's
      // empty foot, as the List part's own menu is.
      const roomMenu = async (line) => {
        const room = h.locator('aside [data-side-tab-tree]').first()
        await room.evaluate((el) => el.scrollIntoView({ block: 'end' })); await wait(300)
        const box = await room.boundingBox()
        await h.mouse.click(box.x + box.width / 2, box.y + box.height - 8, { button: 'right' }); await wait(300)
        const item = h.getByRole('menuitem', { name: line }).first()
        // Missing, the check after it says so; the walk goes on.
        if (!(await item.count())) { console.log(`no "${line}" in the room's menu:`, await h.locator('[role="menu"]').last().innerText().catch(() => '')); await h.keyboard.press('Escape'); return }
        await item.click(); await wait(350)
      }
      check('Writing hides the Passages folder to start', (await h.locator(`aside [data-side-folder="${passages}"], aside [data-folder-open="${passages}"], [data-page="articles"] [data-folder-open="${passages}"]`).count()) === 0)
      await roomMenu('Show Passages')
      // Its row as the sidebar draws it in the look the part is in: the tree's (`data-side-folder`) or, Writing as its List
      // as the List part left it, the List's (`data-folder-open`); muted either way (`data-app-kept`).
      const row = h.locator(`aside [data-side-folder="${passages}"], aside [data-folder-open="${passages}"]`)
      check('Writing\'s "Show Passages" shows it in the sidebar, muted as the app\'s own', await until(async () => (await row.count()) === 1) && (await row.first().getAttribute('data-app-kept')) === '')
      await shot('writing-passages-shown')
      await roomMenu('Hide Passages')
      check('and "Hide Passages" puts it out of sight again', await until(async () => (await row.count()) === 0))
    }
  }

  // One kind of note (the owner, 18 Dec: "there still seems to be some artificial seperateion between notes in inbox and
  // notes in writing and sometimes both coexistin in writing folders", then "fix all and consequeneces"). An everyday
  // user keeps a note from Writing's top and one from the Inbox in one folder: both are kept notes, and each takes every
  // exit from its own row's menu there: a gem (once), the Bin and back with ⌘Z, and “Move to…” › “Writing, at the top”
  // leaves it there, never back in the Inbox; a task from the Kind chip on its page (“A task”).
  {
    await c.size(1180, 800); await wait(400)
    const notes = await h.evaluate(() => window.api.captures.list())
    const top = new Set((await c.v('folders:items', 'unfiled')).map((one) => one.id))
    const plainNote = (one) => one.kind === 'note' && !one.private && one.label && one.label.length > 3
    const written = notes.find((one) => top.has(one.id) && one.status === 'filed' && plainNote(one))?.id
    const caught = notes.find((one) => one.status === 'open' && plainNote(one))?.id
    const status = async (id) => (await h.evaluate((one) => window.api.captures.get(one), id))?.status
    const whereIs = async (id) => (await c.v('folders:of', 'captures'))[id] ?? null
    check('the sandbox has no page of the old kind: Writing\'s top lists notes', (await c.v('items', 'article')).length === 0 && !!written && !!caught, JSON.stringify({ pages: (await c.v('items', 'article')).length, written, caught }))
    const kind = await c.v('folders:make', 'One kind', null, 'writing')
    await c.v('folders:file', [{ type: 'capture', id: written }, { type: 'capture', id: caught }], kind)
    check('kept in one folder, the note from Writing and the one from the Inbox are both kept notes', (await status(written)) === 'filed' && (await status(caught)) === 'filed' && (await whereIs(caught)) === kind)
    await c.go('articles'); await wait(800)
    // A folder made last stands past the sidebar's first dozen (the sandbox's dozen and those made above): "Show all" first.
    if (!(await h.locator(`[data-side-folder="${kind}"]`).count()) && (await h.locator('aside [data-folders-more]').count())) (await h.locator('aside [data-folders-more]').first().click(), await wait(500))
    // Its row as the sidebar draws it now: the tree's (`data-side-folder`) or, Writing as its List as the steps above left
    // it, the List's (`data-folder-open`), last in a list taller than the sidebar, so brought into view as a person scrolls.
    const kindRow = h.locator(`aside [data-side-folder="${kind}"], aside [data-folder-open="${kind}"]`).first()
    await kindRow.scrollIntoViewIfNeeded(); await kindRow.click(); await wait(1200)
    const row = (id) => h.locator(`[data-page="folders"] button[data-row][data-id="${id}"]`)
    check('both stand on the folder\'s page', (await row(written).count()) === 1 && (await row(caught).count()) === 1)
    // Each line by its name alone: a line's hint under it and its keys are not its name.
    const names = () => h.$$eval('[role="menu"] [role="menuitem"]', (all) => all.map((one) => { const copy = one.cloneNode(true); copy.querySelectorAll('[data-menu-hint], [data-slot$=shortcut], [data-menu-trail]').forEach((each) => each.remove()); return copy.textContent.replace(/\s+/g, ' ').trim() }))
    const pick = async (id, line, then) => {
      await row(id).click({ button: 'right' }); await wait(400)
      const rows = await names()
      const at = rows.findIndex((one) => line.test(one))
      if (at < 0) {
        await h.keyboard.press('Escape'); await wait(300)
        return rows.join(' / ') || 'no menu'
      }
      const item = h.locator('[role="menu"] [role="menuitem"]').nth(at)
      if (!then) { await item.click(); await wait(900); return null }
      // A line that opens more beside it: pointed at, then the line in it.
      await item.hover(); await wait(500)
      const inner = h.locator('[role="menu"] [role="menuitem"]').filter({ hasText: then }).last()
      if (!(await inner.count())) { await h.keyboard.press('Escape'); await h.keyboard.press('Escape'); return `no ${then} under ${rows[at]}` }
      await inner.click(); await wait(900)
      return null
    }
    // A gem is the note itself, marked to remember (kept things, 19 Dec): “Remember” on its row's menu marks it where
    // it is, makes no copy, and the line then reads “Stop remembering”, so it is never made twice.
    const meta = async (id) => (await h.evaluate(() => window.api.captures.list())).find((one) => one.id === id)
    for (const [id, from] of [[written, 'from Writing'], [caught, 'from the Inbox']]) {
      const before = (await h.evaluate(() => window.api.captures.list())).length
      const missing = await pick(id, /^Remember$/)
      const marked = await until(async () => !!(await meta(id))?.rememberedAt)
      const after = (await h.evaluate(() => window.api.captures.list())).length
      check(`a note ${from}, kept in a folder: “Remember” on its menu makes it a gem, the note itself, and it stays in the folder`, !missing && marked && after === before && (await status(id)) === 'filed' && (await whereIs(id)) === kind, missing ?? JSON.stringify({ marked, before, after, status: await status(id) }))
      // Asked again, its menu offers to stop remembering it, never to remember it a second time.
      await row(id).click({ button: 'right' }); await wait(400)
      const lines = await names()
      await h.keyboard.press('Escape'); await wait(300)
      check(`asked again, the note ${from} offers “Stop remembering”, no second “Remember”`, lines.includes('Stop remembering') && !lines.includes('Remember'), lines.slice(0, 6).join(' / '))
    }
    {
      // Task is a kind (the owner's menus, 19 Dec): “Kind” › “Task” on a kept note makes a task linked to it. A kept note's
      // kind is changed on its page's “…” only (the owner, 20 Dec: "e.g the conversion ... or lock etc", "only on note page").
      await row(written).click({ button: 'right' }); await wait(400)
      const offered = await names()
      await h.keyboard.press('Escape'); await wait(300)
      check('a kept note\'s right-click offers no “Kind”', !offered.some((one) => /^Kind/.test(one)), offered.join(' / '))
      await row(written).click(); await wait(1000)
      // Marked to remember with nobody named, its page asks who it is from: on the words' own edge (it stood 8px to their left, 22 Dec).
      const edges = await h.evaluate((id) => {
        const leftOf = (box) => {
          const words = box && document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
          const first = words?.nextNode()
          if (!first) return null
          const range = document.createRange(); range.selectNodeContents(first)
          return Math.round(range.getClientRects()[0]?.left ?? -1)
        }
        const page = document.querySelector(`[data-open="${id}"]`)
        return { asks: leftOf(page?.querySelector('[data-no-source]')), words: leftOf([...(page?.querySelectorAll('.tiptap.ProseMirror > p') ?? [])].find((one) => one.textContent.trim())) }
      }, written)
      check('“No source yet” on a remembered note stands on its words\' left edge', edges.asks !== null && edges.words !== null && Math.abs(edges.asks - edges.words) <= 1, JSON.stringify(edges))
      const wasKind = await pickKind(h, written, 'Task'); await wait(900)
      const missing = wasKind ? null : 'no Kind chip on its page'
      check('A kept note\'s Kind chip, made “Task”, makes the task and leaves the note in its folder', !missing && /task/i.test(await said()) && !/Nothing to make|Only a capture still in the Inbox|None of those/.test(await said()) && (await status(written)) === 'filed' && (await whereIs(written)) === kind, missing ?? (await said()))
      await h.keyboard.press('Escape'); await wait(300)
      // Back to the folder's page, its rows to right-click, as a person goes back to it from the sidebar.
      await kindRow.scrollIntoViewIfNeeded(); await kindRow.click(); await wait(1200)
    }
    {
      const missing = await pick(caught, /^Move to the Bin/)
      check('"Move to the Bin" on a kept note takes it to the Bin and off the folder\'s page', !missing && (await until(async () => (await status(caught)) === 'discarded')) && (await until(async () => (await row(caught).count()) === 0)), missing ?? String(await status(caught)))
      await h.keyboard.press('Meta+z'); await wait(900)
      check('⌘Z brings it back kept in its folder, not in the Inbox', (await until(async () => (await status(caught)) === 'filed')) && (await whereIs(caught)) === kind, String(await status(caught)))
    }
    {
      // “Move to…” › “Writing, at the top”: no “Take out of One kind” (the owner, 20 Dec).
      let missing = await pick(caught, /^Move to…/)
      if (!missing) missing = await h.locator('[data-folder-top]').first().click({ timeout: 4000 }).then(() => wait(900)).then(() => null, () => 'no “Writing, at the top” in the folder picker')
      // Remembered above, it is a gem: out of its folder it stands on Gems' page, which keeps the gems in no folder (the
      // owner, 17 Dec: "shouldnt we keep gems and writing seperate"), kept, never back in the Inbox.
      const onGems = async () => (await c.v('gems')).some((one) => one.id === caught)
      check('"Move to…" › "Writing, at the top" leaves the note kept, a gem in no folder on Gems\' page, never back in the Inbox', !missing && (await until(async () => !(await whereIs(caught)))) && (await status(caught)) === 'filed' &&
        (await onGems()) && !(await c.v('folders:items', 'unfiled')).some((one) => one.id === caught), missing ?? JSON.stringify({ status: await status(caught), folder: await whereIs(caught), onGems: await onGems() }))
    }
    await shot('one-kind')
  }

  // Every note one kind (18 Dec), picked together: four notes made in a folder and three Inbox notes kept there show
  // seven rows of one kind, and seven picked offer one menu: “Kind” › “Task” for seven tasks, “Remember 7”, the Bin.
  {
    const seven = await c.v('folders:make', 'Seven', null, 'writing')
    const sevenId = typeof seven === 'string' ? seven : seven.id
    const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
    const pages = []
    for (let n = 1; n <= 4; n++) {
      const id = await c.v('article:new', sevenId)
      await h.evaluate(([one, body]) => window.api.captures.save(one, { title: body.content[0].content[0].text, body }), [id, doc(`Seven page ${n}`)])
      pages.push(id)
    }
    const inbox = []
    for (let n = 1; n <= 3; n++) inbox.push(await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc(`Seven inbox note ${n}`)))
    await c.v('folders:file', inbox.map((id) => ({ type: 'capture', id })), sevenId)
    // Made last, it stands past the sidebar's first dozen, and the sidebar may show Writing as its List: as for “One kind”.
    if (!(await h.locator(`[data-side-folder="${sevenId}"], [data-folder-open="${sevenId}"]`).count()) && (await h.locator('aside [data-folders-more]').count())) (await h.locator('aside [data-folders-more]').first().click(), await wait(500))
    const sevenRow = h.locator(`aside [data-side-folder="${sevenId}"], aside [data-folder-open="${sevenId}"]`).first()
    await sevenRow.scrollIntoViewIfNeeded(); await sevenRow.click()
    await wait(1200)
    // The sidebar as it stands with “Seven” in it: every row on its own line, none drawn over another, and nothing over
    // the list (r18's frames: “Start here” stood over “Thesis” for seconds, after “Show all” and the folder's opening).
    const sideRows = () => h.evaluate(() => {
      const list = document.querySelector('aside [data-side-list]')
      if (!list) return { rows: 0, over: [], covered: [] }
      const view = list.closest('[data-scroll], .overflow-y-auto') ?? list
      const frame = view.getBoundingClientRect()
      const rows = [...list.querySelectorAll('[data-folder-open], [data-side-folder], button[data-row]')].map((el) => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.height > 0 && box.top >= frame.top && box.bottom <= frame.bottom)
      const name = (el) => el.textContent.trim().slice(0, 24)
      // How it came to stand there: its list slot (in the flow, or the held row's absolute one), and every box between
      // it and the sidebar that is moved by a transform or translate, or marked as carried or sliding.
      const how = (el) => {
        const at = el.closest('[data-index]')
        const moved = []
        for (let one = el; one && one.tagName !== 'ASIDE'; one = one.parentElement) {
          const style = getComputedStyle(one)
          const marks = ['data-held', 'data-carry-piece', 'data-slid', 'data-carried-self'].filter((name) => one.hasAttribute(name))
          if ((style.transform !== 'none' && style.transform !== 'matrix(1, 0, 0, 1, 0, 0)') || (style.translate !== 'none' && style.translate !== '0px') || style.position === 'absolute' || marks.length)
            moved.push(`${one.tagName.toLowerCase()}${marks.map((name) => `[${name}]`).join('')} ${style.position} ${style.transform} ${style.translate}`)
        }
        return `${at ? `slot ${at.className.split(' ')[0]} top=${at.style.top || '-'}` : 'tree'}; ${moved.join(' | ') || 'nothing moved'}`
      }
      const over = []
      for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
        const [a, b] = [rows[i], rows[j]]
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue
        const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top), x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
        if (y > 4 && x > 4) over.push(`${name(a.el)} (${how(a.el)}) / ${name(b.el)} (${how(b.el)})`)
      }
      // The ↓ stands over the list's last, faded row by design (a milestone's card in the sidebar makes the list that short).
      const covered = rows.filter(({ el, box }) => { const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2); return !!top && !el.contains(top) && !top.contains(el) && !top.closest('[data-more-below]') }).map(({ el, box }) => { const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2); return `${name(el)} under ${top.tagName.toLowerCase()}${[...top.attributes].filter((one) => one.name.startsWith('data-')).map((one) => `[${one.name}]`).join('')}` })
      return { rows: rows.length, over, covered }
    })
    const sideNow = await sideRows()
    check('with “Seven” in the sidebar, every row stands on its own line and nothing covers the list', sideNow.rows > 3 && !sideNow.over.length && !sideNow.covered.length, JSON.stringify(sideNow))
    const rows = h.locator('[data-page="folders"] button[data-row]')
    await until(async () => (await rows.count()) === 7)
    const kinds = await rows.evaluateAll((all) => all.map((one) => one.dataset.type))
    check('seven notes in one folder: seven rows, all of one kind', kinds.length === 7 && kinds.every((one) => one === 'capture'), kinds.join())
    // Picked as in Finder, each with ⌘, none opened: a plain click opens the note, and with the folder's notes in the
    // sidebar a folder's page then draws no list of its own, so the rows to pick from were gone (r18).
    for (let n = 0; n < 7; n++) await rows.nth(n).click({ modifiers: ['Meta'] })
    await wait(300)
    await rows.nth(3).click({ button: 'right' })
    await wait(300)
    const offered = (await h.locator('[role="menu"]').last().innerText().catch(() => '')) ?? ''
    // Kept now, all seven: the everyday lines and Archive, a bulk tidy; never “Kind” (the owner, 20 Dec: "some options
    // should not be this easy to access once an item has moved from inbox", "e.g the conversion").
    check('seven picked, pages and Inbox notes kept together: one menu with “Remember 7”, “Archive 7” and the Bin, and no “Kind”', !/^Kind/m.test(offered) && /Remember [0-9,]+/.test(offered) && /Archive 7/.test(offered) && /Bin/.test(offered), offered.replace(/\s+/g, ' ').slice(0, 600))
    // The menu put away, then the picks let go, as a person does before opening one of them.
    await h.keyboard.press('Escape'); await wait(300)
    await h.keyboard.press('Escape')
    await wait(300)
    // A note of the folder opened, as the last run did when the overlap stood: the sidebar unfolds “Seven” to light it.
    await rows.first().click({ timeout: 4000 }).catch(() => {}); await wait(1500)
    const sideOpen = await sideRows()
    check('a note of “Seven” opened, the sidebar unfolds it with every row on its own line and nothing over the list', sideOpen.rows > 3 && !sideOpen.over.length && !sideOpen.covered.length, JSON.stringify(sideOpen))
  }

  // A power user on keys groups two notes at Writing's top with ⌘G, as Figma does, and takes them apart with ⇧⌘G:
  // Writing's notes are the Inbox's kind now, and its groups (panels, not folders) still work on them.
  {
    await c.go('articles'); await wait(1000)
    // Writing's own loose notes, not those hanging under a folder unfolded on the page: the owner's book has “Seven”
    // unfolded there, and its two notes were the ones grouped, inside the folder (r21 +owner's last sheet).
    const rows = h.locator('[data-page="articles"] button[data-row][data-type="capture"]:not([data-folder-page-in] *)')
    await until(async () => (await rows.count()) >= 2)
    const two = [await rows.nth(0).getAttribute('data-id'), await rows.nth(1).getAttribute('data-id')]
    const holding = async () => (await c.v('groups', 'writing')).find((one) => two.every((id) => one.members.includes(id))) ?? null
    // Picked with ⌘, none opened: a plain click opens the note, and with Writing's notes in the sidebar the page then
    // draws no list of its own, so the second row was gone (r20 +owner, a timeout here).
    await rows.nth(0).click({ modifiers: ['Meta'] })
    await rows.nth(1).click({ modifiers: ['Meta'] })
    await wait(300)
    await h.keyboard.press('Meta+g')
    const made = await until(holding)
    check('⌘G on two of Writing\'s notes makes one group of them', !!made && made.folder === 0, JSON.stringify(made))
    check('the group is drawn as a panel in the list, both notes in it', !!made && await until(async () => (await h.locator(`[data-page="articles"] [data-group-block="${made.id}"] button[data-row][data-type="capture"]`).count()) === 2))
    await h.keyboard.press('Escape'); await wait(300)
    // One of its notes picked with ⌘, as above: a plain click opened it, Writing's list went away with the sidebar's notes
    // beside it, and ⇧⌘G went to the open note instead (r21 +owner: the group stood).
    await h.locator(`[data-page="articles"] button[data-row][data-id="${two[0]}"]`).click({ modifiers: ['Meta'] })
    await wait(200)
    await h.keyboard.press('Shift+Meta+g')
    const apart = await until(async () => !(await holding()))
    const filed = await h.evaluate((ids) => window.api.captures.list().then((all) => ids.map((id) => all.find((one) => one.id === id)?.status ?? null)), two)
    const afterApart = await h.evaluate(() => ({ list: document.querySelectorAll('[data-page="articles"] button[data-row]').length, picked: document.querySelectorAll('[data-page="articles"] [data-picked]').length, focus: document.activeElement?.outerHTML.slice(0, 120) ?? null }))
    check('⇧⌘G takes the group apart, both notes still kept in Writing', apart && filed.every((one) => one === 'filed'), JSON.stringify({ apart, filed, group: await holding(), ...afterApart, said: await said() }))
    await shot('writing-group-keys')
  }

  // Writing takes files dragged in from Finder (made in the page: a DataTransfer holding them, never the real Finder):
  // a Markdown file and a plain text file, with a picture among them as a first-timer would. One frame says “Drop to add
  // to Writing”; let go, the two come in as notes by the menu bar's own import, its card saying where they went (a plain
  // .txt came in as nothing, read as Anki cards that were not there), and the picture is said back plainly.
  {
    await c.go('articles'); await wait(1000)
    const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const files = [{ name: 'Reading list.md', text: '# Reading list\n\nThe Rings of Saturn, slowly, a chapter a night.' }, { name: 'Train thoughts.txt', text: 'Saw a heron on the canal at dawn, standing like a question mark.' }, { name: 'heron.png', b64: PNG }]
    const carry = (drop) => h.evaluate(({ files, drop }) => {
      const target = document.querySelector('[data-page="articles"] [data-page-scroll]')
      if (!target) return false
      const data = new DataTransfer()
      for (const one of files) data.items.add(one.b64 ? new File([Uint8Array.from(atob(one.b64), (c) => c.charCodeAt(0))], one.name) : new File([one.text], one.name))
      const box = target.getBoundingClientRect()
      const at = { clientX: box.left + box.width / 2, clientY: box.top + 60, bubbles: true, cancelable: true, dataTransfer: data }
      for (const kind of drop ? ['dragenter', 'dragover', 'drop'] : ['dragenter', 'dragover']) target.dispatchEvent(new DragEvent(kind, at))
      return true
    }, { files, drop })
    const carried = await carry(false)
    const frame = await h.evaluate(() => ({ marks: document.querySelectorAll('[data-finder-mark]').length, words: document.querySelector('[data-finder-mark]')?.textContent ?? '' }))
    check('files carried over Writing show one frame, “Drop to add to Writing”', carried && frame.marks === 1 && frame.words === 'Drop to add to Writing', JSON.stringify(frame))
    await shot('writing-drop-frame')
    await carry(true)
    const card = await until(() => h.evaluate(() => document.querySelector('[data-import-done]')?.textContent ?? ''))
    const kept = await until(async () => {
      // The notes as the lists read them, whole: each by its name or its words.
      const words = JSON.stringify(await h.evaluate(() => window.api.captures.list()))
      return /Reading list|The Rings of Saturn/.test(words) && words.includes('a heron on the canal')
    })
    const toast = await h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent ?? '').find((text) => text.includes('heron.png')) ?? '')
    // Two lines wide, it lay over “New note”: how wide a notice may get was asked in px, and it is said in rem (22 Dec).
    const onNew = await h.evaluate(() => {
      const [one, two] = [[...document.querySelectorAll('[data-toast]')].find((it) => it.textContent.includes('heron.png')), document.querySelector('div[data-new-float]')].map((it) => it?.getBoundingClientRect())
      return one && two ? { notice: [one.left, one.right, one.top, one.bottom].map(Math.round), button: [two.left, two.right, two.top, two.bottom].map(Math.round), clear: one.right <= two.left || one.bottom <= two.top || one.top >= two.bottom } : null
    })
    check('a long notice stands clear of “New note”', !!onNew?.clear, JSON.stringify(onNew))
    check('let go, the Markdown and the text file come in as notes, the import card says where they went, and the picture is said back plainly', !!kept && /in Writing|in your Inbox/.test(card) && /“heron\.png” did not come in\. Writing takes Markdown, text and Word files/.test(toast), JSON.stringify({ kept, card: card.slice(0, 200), toast }))
    // Two kinds of file, two folders: the card names both, with how many went to each.
    check('…and names each folder they went to', /1 is kept in “Markdown” and 1 in “Files”, in Writing/.test(card), card)
    await shot('writing-dropped')
    await h.keyboard.press('Escape'); await wait(500)
  }

  }
  const pageErrors = c.errors.filter((one) => !/ERR_FILE_NOT_FOUND|status of 404/.test(one))
  check('no page errors', !pageErrors.length, pageErrors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
