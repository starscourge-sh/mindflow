// Every menu a person can open, read for rows without an icon. An everyday user walks the whole app on the sandbox book
// (the sidebar, ⌘K, every page), opens each page's "⋯", Sort, Display and View menus, points at every row that has a
// submenu, right-clicks the first row of each kind of thing listed, and in a note right-clicks a selection, opens "/"
// and the block grip's menu. The owner, 18 Dec, of "Eisenhower matrix" with no icon beside "Your order": "im getting
// tired of pointing this out. please run through the entire app and find areas where an icon is missing".
//
// A row counts as missing its icon when it holds [data-menu-icon="missing"] (menuIcon() found no rule for its words),
// or when nothing is drawn before its words (an svg, a picture, an emoji or a small filled swatch) while at least half
// of the other rows in its menu have one. Headings, separators and inputs are not rows.
//
// Where it goes: the sidebar (a place's and a folder's right-click, its "+" and every menu button in it), a tab's
// right-click, ⌘K's first screen, Home, Inbox, Journal (Day, Week, Month, Year), Writing and a folder, a note,
// Review, Tasks (Today, Upcoming, Later, Routines, All, the Eisenhower matrix), Projects, a project and its Board,
// Calendar, Goals and each tab, Questions, Gems, Feed and each tab, Books, Sources, Files and each tab, Settings,
// Powers, Recent, the Bin, Stats. One check per part. QA_ONLY=Tasks,Goals runs only those parts (the whole walk is long:
// split it when SOLO_MAX would stop it). QA_SHOTS: a .json file, or a folder for menu-icons.json, gets every finding,
// every menu read and every menu that did not open.
//   qa/run-one.sh out-x menu-icons-walk QA_SHOTS=/tmp/menu-icons.json
import { mkdirSync, writeFileSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { reachGrip } from './grip-lib.mjs'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, go } = c
h.setDefaultTimeout(5000)
const wait = (ms) => h.waitForTimeout(ms)
const ONLY = process.env.QA_ONLY?.split(',').map((one) => one.trim().toLowerCase())

const ROOTS = '[role="menu"], [data-radix-popper-content-wrapper], .tiptap-slash-menu, [role="dialog"][aria-label="Search"]'
const ROWS = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], .tiptap-slash-menu-list > button, button:has(> [data-action-label])'
const found = [] // { part, where, menu, row }
const opened = [] // { part, where, menu, rows }
const unopened = [] // { part, where, what, why }
const told = new Set()
let part = ''

// In the page: every open menu (the outermost of each), its rows, and which of them lack an icon. Menus and rows with a
// submenu are marked once with a token of their own, so a second read (a submenu now open) knows them again.
const READ = ([ROOTS, ROWS]) => {
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
  const token = () => String((window.__miToken = (window.__miToken ?? 0) + 1))
  // Drawn: an svg or picture, or a small filled swatch; never a tick's mark, which stands apart (absolute) at the row's edge.
  const drawn = (el, row) => {
    for (let up = el; up && up !== row; up = up.parentElement) if (getComputedStyle(up).position === 'absolute') return false
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) return false
    // The tick on the order in use is a mark, not the row's drawing (display.tsx SortList).
    if (el.closest('[data-menu-tick]') || el.matches('svg.lucide-check')) return false
    if (el.matches('svg, img, canvas, picture')) return true
    if (r.width > 28 || r.height > 28) return false
    const s = getComputedStyle(el)
    // A ring drawn with a border, as a task's priority is (task-input.tsx PriorityRing), is drawn too.
    return s.backgroundImage !== 'none' || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor) || (parseFloat(s.borderTopWidth) > 0 && s.borderTopLeftRadius !== '0px')
  }
  // Whether something is drawn before the row's first word.
  const lead = (row) => {
    let result = null
    const visit = (node) => {
      if (result !== null) return
      if (node.nodeType === 3) {
        if (/\p{Extended_Pictographic}/u.test(node.textContent)) result = true
        else if (/[\p{L}\p{N}]/u.test(node.textContent)) result = false
        return
      }
      if (node.nodeType !== 1) return
      if (node.matches('[data-menu-icon="missing"]')) return void (result = false)
      if (drawn(node, row)) return void (result = true)
      if (node.matches('svg')) return
      for (const child of node.childNodes) visit(child)
    }
    visit(row)
    return result === true
  }
  const roots = [...document.querySelectorAll(ROOTS)].filter((el) => shown(el) && !el.parentElement?.closest(ROOTS))
  return roots.map((root) => {
    root.dataset.miRoot ??= token()
    // A book's cover over the book menu is a picture with its name under it, not a line (taller than any row).
    const rows = [...root.querySelectorAll(ROWS)].filter((row) => shown(row) && !row.parentElement.closest(ROWS) && row.getBoundingClientRect().height <= 60)
    const read = rows.map((row) => ({ text: (row.innerText || row.textContent || '').trim().split('\n')[0].trim().slice(0, 80), icon: lead(row), flagged: !!row.querySelector('[data-menu-icon="missing"]') }))
    const withIcon = read.filter((one) => one.icon).length
    const missing = read.filter((one) => one.text && (one.flagged || (!one.icon && withIcon > 0 && withIcon * 2 >= read.length - 1))).map((one) => one.text)
    const subs = rows.filter((row) => row.getAttribute('aria-haspopup') === 'menu').map((row) => (row.dataset.miSub ??= token()))
    const name = root.getAttribute('aria-label') || root.querySelector('[role="menu"][aria-label]')?.getAttribute('aria-label') || ''
    return { id: root.dataset.miRoot, name, rows: read.length, missing, subs }
  })
}
const read = () => h.evaluate(READ, [ROOTS, ROWS])
const anyMenu = () => h.evaluate((sel) => [...document.querySelectorAll(sel)].some((el) => el.getClientRects().length), ROOTS).catch(() => false)
const closeAll = async () => { for (let i = 0; i < 4 && (await anyMenu()); i++) { await h.keyboard.press('Escape'); await wait(250) } }
const take = (where, label, roots) => {
  for (const root of roots) {
    const menu = [label, root.name].filter(Boolean).join(' · ')
    opened.push({ part, where, menu, rows: root.rows })
    for (const row of root.missing) {
      const key = `${where}|${menu}|${row}`
      if (!told.has(key)) { told.add(key); found.push({ part, where, menu, row }) }
    }
  }
}

/**
 * Opens one menu (`target`: a locator to click, or a function that opens it), reads it, points at each row with a
 * submenu in turn (at most 10, one level down) and reads what opens, then closes it all with Escape.
 */
const menu = async (where, label, target, { right = false } = {}) => {
  await closeAll()
  try {
    if (typeof target === 'function') await target()
    else if (!(await target.count())) return void unopened.push({ part, where, what: label, why: 'not on screen' })
    else await target.first().click({ button: right ? 'right' : 'left', timeout: 3000 })
  } catch (error) {
    unopened.push({ part, where, what: label, why: error.message.split('\n')[0].slice(0, 160) })
    return closeAll()
  }
  await wait(450)
  const roots = await read()
  if (!roots.length) { unopened.push({ part, where, what: label, why: 'no menu came' }); return closeAll() }
  take(where, label, roots)
  const known = new Set(roots.map((one) => one.id))
  for (const sub of roots.flatMap((one) => one.subs).slice(0, 10)) {
    const row = h.locator(`[data-mi-sub="${sub}"]`).first()
    if (!(await row.count()) || !(await row.isVisible())) continue
    const name = ((await row.innerText().catch(() => '')) || '').trim().split('\n')[0]
    await row.hover({ timeout: 2000 }).catch(() => {}); await wait(450)
    const now = (await read()).filter((one) => !known.has(one.id))
    if (!now.length) unopened.push({ part, where, what: `${label} › ${name}`, why: 'its submenu did not open on hover' })
    take(where, `${label} › ${name}`, now)
  }
  await closeAll()
}

// The page in front: its menu buttons (every "⋯", and the Sort, Display, View and Filter popovers) outside its list
// rows and notes, at most 8, marked to be clicked.
const triggers = () => h.evaluate(() => {
  for (const el of document.querySelectorAll('[data-mi-trigger]')) el.removeAttribute('data-mi-trigger')
  const page = [...document.querySelectorAll('[data-pane-front] [data-page], [data-page]')].find((el) => !el.matches('button, .pdf-page') && el.checkVisibility({ visibilityProperty: true }))
  if (!page) return []
  const named = (b) => (b.getAttribute('aria-label') || b.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40)
  const seen = new Set()
  return [...page.querySelectorAll('button[aria-haspopup="menu"], button[aria-haspopup="dialog"]')]
    .filter((b) => b.getClientRects().length && !b.closest('[data-row], [data-task-row], [data-task-card], [data-deck-row], .tiptap, aside'))
    .filter((b) => b.getAttribute('aria-haspopup') === 'menu' || /sort|display|view|more|option|filter|group|show|look/i.test(named(b)))
    .filter((b) => !seen.has(named(b)) && seen.add(named(b)))
    .slice(0, 8)
    .map((b, i) => (b.setAttribute('data-mi-trigger', String(i)), named(b) || `menu button ${i + 1}`))
})
// The first of each kind of thing listed on the page in front, marked to be right-clicked.
const KINDS = [['task', '[data-task-row] [data-title]'], ['board card', '[data-task-card]'], ['project', '[data-project-row]'], ['deck', '[data-deck-row]'],
  ['event', '[data-cal-event]'], ['book', '[data-reading-book]'], ['folder', '[data-folder-open]'], ['feed item', '[data-feed-words], [data-feed-quote], [data-feed-title]'],
  ['queue item', '[data-queue-row]'], ['row', '[data-row][data-id]']]
const kinds = () => h.evaluate((KINDS) => {
  for (const el of document.querySelectorAll('[data-mi-row]')) el.removeAttribute('data-mi-row')
  const page = [...document.querySelectorAll('[data-pane-front] [data-page], [data-page]')].find((el) => !el.matches('button, .pdf-page') && el.checkVisibility({ visibilityProperty: true }))
  if (!page) return []
  return KINDS.flatMap(([kind, sel]) => {
    const one = [...page.querySelectorAll(sel)].find((el) => el.getClientRects().length && !el.closest('aside') && !(kind === 'row' && el.closest('[data-task-row], [data-task-card], [data-deck-row]')))
    return one ? [(one.setAttribute('data-mi-row', kind), kind)] : []
  })
}, KINDS)
const tabsOf = () => h.evaluate(() => {
  const page = [...document.querySelectorAll('[data-pane-front] [data-page], [data-page]')].find((el) => !el.matches('button, .pdf-page') && el.checkVisibility({ visibilityProperty: true }))
  const chips = page?.querySelector('[data-chips]')
  return chips ? { chips: chips.getAttribute('data-chips'), tabs: [...chips.querySelectorAll('[data-chip]')].map((one) => one.getAttribute('data-chip')).slice(0, 6) } : null
})

/** Every menu on the page in front: its buttons' menus, then a right-click on the first of each kind listed. */
const walk = async (where, { noun = 'row' } = {}) => {
  const list = await triggers()
  for (let i = 0; i < list.length; i++) await menu(where, `“${list[i]}”`, h.locator(`[data-mi-trigger="${i}"]`))
  for (const kind of await kinds()) await menu(where, `right-click on the first ${kind === 'row' ? noun : kind}`, h.locator(`[data-mi-row="${kind}"]`), { right: true })
}
/** The same, on each of the page's tabs (at most 6). */
const everyTab = async (where, options) => {
  const row = await tabsOf()
  if (!row) return walk(where, options)
  for (const tab of row.tabs) {
    await h.locator(`[data-chips="${row.chips}"] [data-chip="${tab}"]`).first().click({ timeout: 3000 }).catch(() => {}); await wait(900)
    await walk(`${where} › ${tab}`, options)
  }
}
const page = async (where, id, options) => { if (await go(id)) await walk(where, options); else unopened.push({ part, where, what: 'the page', why: `go('${id}') never came` }) }

/** One part of the app, and its one check: every row read in its menus has its icon. */
const section = async (name, run) => {
  if (ONLY && !ONLY.includes(name.toLowerCase())) return
  part = name
  try { await run() } catch (error) { check(`${name}: the walk ran to its end`, false, error.message.split('\n')[0]) }
  await closeAll()
  const mine = found.filter((one) => one.part === name)
  const menus = opened.filter((one) => one.part === name).length
  check(`${name}: every menu row has its icon`, !mine.length,
    !menus ? `no menu opened (${unopened.filter((one) => one.part === name).map((one) => `${one.where} ${one.what}: ${one.why}`).join(' | ')})`
      : mine.length ? `${mine.length} missing in ${menus} menus: ${mine.map((one) => `${one.where} › ${one.menu}: “${one.row}”`).join(' | ')}` : `${menus} menus read`)
}

try {
  await section('Sidebar and tabs', async () => {
    await go('home')
    await menu('Sidebar', 'right-click on a place', h.locator('aside [data-side-row]'), { right: true })
    await menu('Sidebar', 'right-click on a folder', h.locator('aside [data-side-folder]'), { right: true })
    // Its "+" and every other menu button in it (the book's menu at its foot), at most 6.
    const list = await h.evaluate(() => {
      for (const el of document.querySelectorAll('[data-mi-side]')) el.removeAttribute('data-mi-side')
      return [...document.querySelectorAll('aside button[aria-haspopup="menu"]')].filter((b) => b.getClientRects().length).slice(0, 6)
        .map((b, i) => (b.setAttribute('data-mi-side', String(i)), (b.getAttribute('aria-label') || b.innerText || `button ${i + 1}`).trim().slice(0, 40)))
    })
    for (let i = 0; i < list.length; i++) await menu('Sidebar', `“${list[i]}”`, h.locator(`[data-mi-side="${i}"]`))
    await menu('Tabs', 'right-click on a tab', h.locator('[data-tab] [role="tab"]'), { right: true })
  })

  await section('Command bar', () => menu('⌘K', 'its first screen', async () => { await h.keyboard.press('Meta+k'); await wait(700) }))

  await section('Home', () => page('Home', 'home'))
  await section('Inbox', () => page('Inbox', 'inbox', { noun: 'note' }))
  await section('Journal', async () => {
    for (const [where, id] of [['Journal › Day', 'day'], ['Journal › Week', 'weekpage'], ['Journal › Month', 'monthpage'], ['Journal › Year', 'yearpage']]) await page(where, id)
  })
  await section('Writing', async () => {
    await page('Writing', 'articles', { noun: 'page' })
    const folder = h.locator('aside [data-side-folder]').first()
    if (await folder.count()) { await folder.click({ modifiers: ['Meta'] }); await wait(1500); await walk('Writing › a folder', { noun: 'page' }) }
    else unopened.push({ part, where: 'Writing › a folder', what: 'the folder', why: 'no folder in the sidebar' })
  })

  await section('Note', async () => {
    if (!(await go('articles'))) throw new Error('Writing never came')
    await h.locator('[data-page="articles"] [data-row][data-id]').first().click(); await wait(1500)
    const editor = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
    await h.locator(editor).first().waitFor({ timeout: 8000 })
    await walk('Note')
    // A paragraph with words: the selection's right-click, then the grip's menu beside it.
    const block = h.locator(`${editor} > p`).filter({ hasText: /\w{3}/ }).first()
    await menu('Note', 'right-click on a selection', async () => {
      await block.click({ clickCount: 3 }); await wait(300)
      await block.click({ button: 'right' })
    })
    await menu('Note', 'the block grip', async () => {
      const r = await block.boundingBox()
      const at = { x: r.x + 24, y: r.y + Math.min(r.height / 2, 12) }
      await h.mouse.move(at.x, at.y)
      const g = await reachGrip(h, { top: at.y - 30, bottom: at.y + 30 }, { timeout: 5000 })
      await h.mouse.click(g.x, g.y)
    })
    // "/" on a new line at the note's end; the line and the "/" are taken back after.
    await menu('Note', '“/”', async () => {
      await h.locator(`${editor} > *`).last().click(); await h.keyboard.press('End')
      await h.keyboard.press('Enter'); await h.keyboard.type('/', { delay: 30 }); await wait(400)
    })
    const last = () => h.locator(`${editor} > *`).last().innerText().then((one) => one.trim()).catch(() => 'x')
    for (let i = 0; i < 2 && ['/', ''].includes(await last()); i++) await h.keyboard.press('Backspace')
  })

  await section('Review', () => page('Review', 'review', { noun: 'card' }))
  await section('Tasks', async () => {
    for (const [where, id] of [['Tasks › Today', 'today'], ['Tasks › Upcoming', 'upcoming'], ['Tasks › Later', 'later'], ['Tasks › Routines', 'routines'], ['Tasks › All', 'alltasks'], ['Tasks › Eisenhower matrix', 'matrix']]) await page(where, id, { noun: 'task' })
  })
  await section('Projects', async () => {
    await page('Projects', 'projects')
    // A project to open: the sandbox's first, else one made through the screen as a person makes it.
    // The row a person sees: the sidebar's tree of the same projects may be folded away, its rows there but hidden.
    const rowOf = h.locator('[data-project-row]').filter({ visible: true })
    if (!(await rowOf.count())) {
      await h.locator('[data-projects-new], [data-projects-first]').first().click(); await wait(700)
      await h.keyboard.type('Menu walk'); await h.keyboard.press('Enter'); await wait(1000)
    }
    await rowOf.first().click(); await wait(1300)
    await walk('Projects › a project', { noun: 'task' })
    // The walk's Esc may have stepped back up to Projects: a person opens the project again, then its Board.
    const board = h.locator('[data-project-look="board"]').filter({ visible: true })
    if (!(await board.count())) { await rowOf.first().click(); await wait(1300) }
    await board.first().click(); await wait(1200)
    await walk('Projects › a project › Board', { noun: 'task' })
  })
  await section('Calendar', () => page('Calendar', 'calendar'))
  await section('Goals', async () => { if (await go('goals')) await everyTab('Goals', { noun: 'goal' }) })
  await section('Questions', () => page('Questions', 'questions', { noun: 'question' }))
  await section('Gems', () => page('Gems', 'nuggets', { noun: 'gem' }))
  await section('Feed', async () => { if (await go('feed')) await everyTab('Feed') })
  await section('Books, Sources and Files', async () => {
    await page('Books', 'reading', { noun: 'book' })
    await page('Sources', 'sources', { noun: 'source' })
    if (await go('media')) await everyTab('Files', { noun: 'file' })
  })
  await section('Settings', () => page('Settings', 'settings'))
  await section('Powers', () => page('Powers', 'powers'))
  await section('Recent', () => page('Recent', 'recent'))
  await section('Bin', () => page('Bin', 'discarded'))
  await section('Stats', () => page('Stats', 'stats'))

  check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
  console.log(`NOTE  ${opened.length} menus read, ${found.length} rows without an icon, ${unopened.length} menus that did not open`)
  for (const one of unopened) console.log(`NOTE  did not open: ${one.where} › ${one.what} (${one.why})`)
} catch (error) {
  check('ran to the end', false, error.message.split('\n')[0])
} finally {
  const out = process.env.QA_SHOTS
  if (out) {
    const file = out.endsWith('.json') ? out : (mkdirSync(out, { recursive: true }), `${out}/menu-icons.json`)
    writeFileSync(file, JSON.stringify({ missing: found, menus: opened, unopened }, null, 2))
    console.log(`NOTE  findings written to ${file}`)
  }
  await c.close()
  done()
}
