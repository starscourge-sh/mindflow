// Any sidebar row goes anywhere: dragged into another block, it joins that block.
// A line shows where it will land; letting go puts it there, on screen and saved
// (sidebarOrder plus sidebarGroups), and it holds after a restart. Over Pinned
// there is no line, the pointer and the lifted row say no, and it goes back.
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/sidebar-drag.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const NATURAL = { inbox: 'Write', home: 'Write', day: 'Write', articles: 'Write', nuggets: 'Library', sources: 'Library', media: 'Library', review: 'Write', today: 'Write', calendar: 'Write' }

/** Each block as drawn: its key and the rows' names, top to bottom. */
const blocks = (h) => h.evaluate(() => [...document.querySelectorAll('aside nav [data-drop-block]')].map((one) => ({
  key: one.getAttribute('data-drop-block'),
  rows: [...one.querySelectorAll('[data-sortable-id]')].map((row) => row.getAttribute('data-sortable-id'))
})))
const flat = (all) => all.map((one) => `${one.key}: ${one.rows.join(' ')}`).join(' | ')
const box = (h, id) => h.evaluate((id) => {
  // In sight first: the sidebar is taller than the window now (Journal's scales under its row), and Bin sits below it.
  const el = document.querySelector(`aside nav [data-sortable-id="${id}"]`)
  el?.scrollIntoView({ block: 'nearest' })
  const r = el?.getBoundingClientRect()
  return r && { x: r.left + 40, y: r.top + r.height / 2, top: r.top, bottom: r.bottom }
}, id)

/** Carries `id` to height `y`, reads what the sidebar shows just before letting go, then lets go. */
async function carry(h, id, y) {
  const from = await box(h, id)
  // A place read once the carried row is in sight: bringing it into sight can scroll the sidebar under a place read before.
  if (typeof y === "function") y = await y()
  await h.mouse.move(from.x, from.y)
  await h.mouse.down()
  await h.mouse.move(from.x, from.y + (y > from.y ? 8 : -8), { steps: 3 })
  await h.mouse.move(from.x, y, { steps: 14 })
  await h.waitForTimeout(250)
  const shown = await h.evaluate(() => ({
    line: document.querySelector('[data-drop-line]')?.getAttribute('data-drop-line') ?? null,
    refused: document.documentElement.hasAttribute('data-drag-refused'),
    // Said on the carried card itself, as every list's refusal is (carry.tsx's CarriedCard).
    said: document.querySelector('[data-carried-card] [data-drag-label][data-refused]')?.textContent ?? '',
    cursor: getComputedStyle(document.querySelector("[data-carry-cursor]") ?? document.body).cursor
  }))
  await h.mouse.up()
  await h.waitForTimeout(900)
  return shown
}

/** The drop the line promised, checked on screen and in what was saved. */
async function lands(c, name, id, y) {
  const before = await blocks(c.h)
  const shown = await carry(c.h, id, y)
  check(`${name}: a line shows where it goes`, !!shown.line && !shown.refused, JSON.stringify(shown))
  if (!shown.line) return
  const [block, next] = shown.line.split(':')
  const after = await blocks(c.h)
  const into = after.find((one) => one.key === block)
  const at = into?.rows.indexOf(id) ?? -1
  const right = at >= 0 && (next ? into.rows[at + 1] === next : at === into.rows.length - 1)
  check(`${name}: it lands where the line was (${shown.line})`, right, `${flat(before)}  ->  ${flat(after)}`)
  const s = await c.v('settings')
  const savedBlock = s.sidebarGroups?.[id] ?? NATURAL[id] ?? 'rest'
  const order = s.sidebarOrder ?? []
  // Within each block the rows keep the saved order (blocks group them, so the whole list is not in it).
  const inOrder = after.every((one) => { const rows = one.rows.filter((row) => order.includes(row)); return JSON.stringify(rows) === JSON.stringify(order.filter((row) => rows.includes(row))) })
  check(`${name}: saved in that block and that order`, savedBlock === block && (order.length === 0 || inOrder), `${savedBlock}; ${order.join(' ')}`)
}

let c = await sandbox({ width: 1100, height: 900 })
let held = null
try {
  await c.v('settings:set', { sidebarOrder: [], sidebarGroups: {}, sidebarShown: null })
  await c.h.reload(); await c.h.waitForTimeout(2200)
  console.log('at start:', flat(await blocks(c.h)))

  // 1. Review into the last block, empty to start (the Bin was its one row until 8 Nov; it sits in the sidebar's foot
  // now with Archived and the powers, places.tsx FOOT, and Lookups is a tab of Questions, no row of its own).
  // The sidebar is taller than a 900px window (Writing's folders, Favorites, Recent): the empty block at its end is
  // brought into sight first, as a person scrolls down to it, so the carry ends on it and not below the window.
  const rest = await c.h.evaluate(() => { const one = document.querySelector('aside nav [data-drop-block="rest"]'); one?.scrollIntoView({ block: 'end' }); return one ? one.getBoundingClientRect().top : null })
  check('there is a last block to carry into', rest !== null)
  if (rest !== null) await lands(c, 'Review into the empty last block', 'review', () => c.h.evaluate(() => document.querySelector('aside nav [data-drop-block="rest"]').getBoundingClientRect().top))
  // 1b. And from there back into the first block, under Calendar (Home is a window's height above it now).
  await lands(c, 'Review back under Calendar', 'review', async () => (await box(c.h, 'calendar')).bottom - 2)
  // 2. Calendar above Inbox: from Do to the very top.
  // Back to the sidebar's top, as a person scrolls up, so Inbox and Calendar are both in sight.
  await c.h.evaluate(() => document.querySelector('aside nav [data-drop-block]')?.scrollIntoView({ block: 'start' })); await c.h.waitForTimeout(300)
  await lands(c, 'Calendar above Inbox', 'calendar', (await box(c.h, 'inbox')).top + 2)
  // 3. Back to the usual, then Inbox below Calendar: from the top to Do's end.
  await c.v('settings:set', { sidebarOrder: [], sidebarGroups: {} }); await c.h.waitForTimeout(900)
  await lands(c, 'Inbox below Calendar', 'inbox', (await box(c.h, 'calendar')).bottom - 2)
  // 5. Onto Favorites: refused, shown, and back where it was.
  // Favorites sits under the window's foot now: it is brought into sight, and the page carried is the one just above
  // it (Calendar), in sight too, so the sidebar does not scroll between reading where Favorites is and carrying to it.
  const pinned = await c.h.evaluate(() => { const one = document.querySelector('aside nav [data-side-drop="pinned"]'); one?.scrollIntoView({ block: 'center' }); const r = one?.getBoundingClientRect(); return r && r.height > 0 ? r.top + r.height / 2 : null })
  await c.h.waitForTimeout(300)
  check('there is a Favorites part to try', pinned !== null)
  if (pinned !== null) {
    const was = await blocks(c.h)
    const wasSaved = await c.v('settings')
    const shown = await carry(c.h, 'calendar', pinned)
    check('over Favorites: no line, the page is marked refused', !shown.line && shown.refused, JSON.stringify(shown))
    check('over Favorites: the pointer says no', shown.cursor === 'not-allowed', shown.cursor)
    check('over Favorites: the lifted row says why', /can’t go in Favorites/.test(shown.said), shown.said)
    const now = await c.v('settings')
    check('let go over Favorites: nothing moved, on screen or saved', flat(await blocks(c.h)) === flat(was) && JSON.stringify(now.sidebarOrder) === JSON.stringify(wasSaved.sidebarOrder) && JSON.stringify(now.sidebarGroups) === JSON.stringify(wasSaved.sidebarGroups), flat(await blocks(c.h)))
  }

  // 6. Customize lists the same order.
  held = await blocks(c.h)
  await c.h.locator('aside nav [data-sortable-id="home"] button[data-side-row]').first().click({ button: 'right' }); await c.h.waitForTimeout(500)
  await c.h.locator('[role=menu] [role=menuitem]', { hasText: 'Customize the sidebar…' }).first().click(); await c.h.waitForTimeout(1000)
  const listed = await c.h.evaluate(() => [...document.querySelectorAll('[data-show-part]')].map((part) => ({ key: part.getAttribute('data-show-part'), rows: [...part.querySelectorAll('[data-show-row]')].map((one) => one.getAttribute('data-show-row')) })))
  const drawn = held.map((one) => `${one.key}: ${one.rows.join(' ')}`)
  const onScreen = (id) => held.some((b) => b.rows.includes(id))
  // Writing's folders are drawn under it in the sidebar but are not pages Customize shows or hides: both sides are read
  // on the rows they share.
  const inList = (id) => listed.some((p) => p.rows.includes(id))
  const same = held.filter((one) => one.rows.some(inList)).every((one) => listed.find((p) => p.key === one.key)?.rows.filter(onScreen).join(" ") === one.rows.filter(inList).join(" "))
  check('Customize lists the same blocks and order', same, `${drawn.join(' | ')}  vs  ${listed.map((one) => `${one.key}: ${one.rows.join(' ')}`).join(' | ')}`)
  await c.h.keyboard.press('Escape'); await c.h.waitForTimeout(400)
  check('no page errors', !c.errors.some((one) => one.includes('PAGEERROR')), c.errors.join(' | '))
} finally {
  await c.close()
}

// 7. After a restart the order holds.
c = await sandbox({ width: 1100, height: 900 })
try {
  await c.h.waitForTimeout(2200)
  const now = await blocks(c.h)
  check('after a restart, the same blocks and order', held && flat(now) === flat(held), `${flat(now)}  vs  ${held && flat(held)}`)
} finally {
  await c.close()
}
done()
