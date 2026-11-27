// Groups in a kept list, end to end, with frames of every change as it
// happens: a drag rested on a row's middle (the group about to form) and near its
// edge (only a line), a note carried out of its group, a group forming,
// picking rows with ⌘-click and the menu that speaks for them, ⌃⌘N, ← and →
// on a group's row, folding, Separate and its Undo (groups as they were before groups became folders, 1 Nov); then a restart to see it
// all kept, the hand cursors, a dark theme, and the chips another sort shows.
//
//   npx electron-vite build --outDir out-groups
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=out-groups/main/index.js HALIGTREE_QA_AWAY=1 SHOTS=<dir> node qa/groups.mjs
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const dir = process.env.SHOTS ?? `${process.env.QA_DATA}/shots`
mkdirSync(dir, { recursive: true })
const results = []
const check = (name, ok, detail = '') => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`) }

const TITLES = ['Spaced repetition, a primer', 'How memory palaces work', 'Reading list for October', 'Notes on Zettelkasten', 'The forgetting curve', 'Interleaving beats blocking']

const open = async (fresh = true) => {
  const c = await sandbox({ width: 1100, height: 1000 })
  // From a book with no folders yet: the sandbox's own are taken away, their notes left where they are.
  if (fresh) for (const list of ['article', 'nugget']) for (const group of await c.v('groups', list)) await c.v('groups:delete', group.id)
  // Every page loose in Writing, as this journey uses them ("Mnemosyne's problem" among them): the sandbox keeps some
  // in its folders (History), where they are no rows of Writing's own list to carry.
  if (fresh) await c.v('folders:file', (await c.v('items', 'article')).map((one) => ({ type: 'article', id: one.id })), null)
  // Your own order, as a list: where groups show.
  await c.h.evaluate(() => localStorage.setItem('view:article', JSON.stringify({ sort: 'manual', group: 'none', filter: {}, density: 'list' })))
  return c
}
const articles = async (c) => { await c.go('articles'); await c.h.waitForTimeout(600) }
const row = (c, title) => c.h.locator('button[data-row]', { hasText: title }).first()
// The sandbox's own pages fill the list past the window, which draws only the rows near the screen: scrolled to until drawn.
const reach = async (c, what) => {
  const one = typeof what === 'string' ? row(c, what) : what
  if (await one.count()) return one
  const scroll = async () => {
    await c.h.evaluate(() => { let box = document.querySelector('[data-pane] [data-row]'); while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement; if (box) box.scrollTop = 0 })
    for (let i = 0; i < 30 && !(await one.count()); i++) {
      await c.h.mouse.move(700, 450)
      await c.h.mouse.wheel(0, 300)
      await c.h.waitForTimeout(120)
    }
  }
  await scroll()
  await one.scrollIntoViewIfNeeded().catch(() => {})
  return one
}
/** Any group folded opened again (a click on its row), so the notes in it are rows. */
const openAll = async (c) => {
  for (let i = 0; i < 10; i++) {
    const shut = c.h.locator('[data-group-row][aria-expanded="false"]').first()
    if (!(await shut.count())) return
    await shut.click()
    await c.h.waitForTimeout(250)
  }
}
const head = (c, name) => (name ? c.h.locator('[data-group-row]', { hasText: name }) : c.h.locator('[data-group-row]')).first()
const groupsNow = (c) => c.v('groups', 'article')
const named = async (c, name) => (await groupsNow(c)).find((one) => one.name === name)
const said = (c) => c.h.evaluate(() => document.querySelector('[data-drag-label]')?.textContent ?? '')

/** A few frames of whatever is moving now, of the list only. */
async function frames(c, name, count = 5, gap = 45) {
  for (let i = 0; i < count; i++) {
    await c.h.screenshot({ path: `${dir}/${name}-${i}.png`, clip: { x: 228, y: 80, width: 864, height: 560 } })
    if (gap) await c.h.waitForTimeout(gap)
  }
}

/** Press on one row and carry it to `at` (0 top, 1 bottom) of another, slowly, as a hand would; `hold` runs before letting go. */
async function carry(c, from, to, at = 0.5, { hold, up = true, shift = false } = {}) {
  // Drawn first: the list draws only the rows near the screen, so a row far down is scrolled to, as a person would,
  // before it is pressed or aimed at (a row not yet drawn left the press waiting 30 s and the rest of the run undone).
  if (!(await to.count())) await reach(c, to)
  if (!(await from.count())) await reach(c, from)
  // The way from the row to where it goes brought to the list's middle first, as a person scrolls to see both: left in
  // the list's bottom tenth, the list scrolls by itself under a held row and it never rests on a row's middle. Both
  // stay in sight (centring the target alone scrolled a row far above it out of the window).
  const [fe, te] = [await from.elementHandle({ timeout: 8000 }).catch(() => null), await to.elementHandle({ timeout: 8000 }).catch(() => null)]
  if (fe && te) await c.h.evaluate(([f, t]) => {
    let box = t.parentElement
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement
    if (!box) return
    const [a, b, view] = [f.getBoundingClientRect(), t.getBoundingClientRect(), box.getBoundingClientRect()]
    box.scrollTop += (Math.min(a.top, b.top) + Math.max(a.bottom, b.bottom)) / 2 - (view.top + view.height / 2)
  }, [fe, te])
  await c.h.waitForTimeout(250)
  // Pressed where the row is on screen: a row picked further up can be scrolled off by the time it is carried.
  const off = await from.evaluate((el) => { const box = el.getBoundingClientRect(); return box.top < 0 || box.bottom > innerHeight })
  if (off) await from.scrollIntoViewIfNeeded().catch(() => {})
  const a = await from.boundingBox()
  const b = await to.boundingBox()
  await c.h.mouse.move(a.x + 60, a.y + a.height / 2)
  if (shift) await c.h.keyboard.down('Shift')
  await c.h.mouse.down()
  // The first nudge already heads for the target, as a hand's would: a nudge the other way scrolls the list away from it.
  await c.h.mouse.move(a.x + 60, a.y + a.height / 2 + (b.y + b.height * at < a.y + a.height / 2 ? -8 : 8), { steps: 4 })
  await c.h.mouse.move(b.x + 60, b.y + b.height * at, { steps: 24 })
  if (hold) await hold()
  else await c.h.waitForTimeout(250)
  if (up) await c.h.mouse.up()
  if (shift) await c.h.keyboard.up('Shift')
}
/** The rows as drawn, top to bottom, and which are picked. */
const order = (c) => c.h.evaluate(() => [...document.querySelectorAll('[data-row]:not([data-lifted] *)')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((one) => one.textContent.replace(/(now|\d+(mo|[dwyhm])).*$/, '').trim()))
/** The loose rows, top to bottom: the rows outside every folder (folders stand first, Finder's way). */
const looseOrder = (c) => c.h.evaluate(() => [...document.querySelectorAll('[data-row]:not([data-lifted] *)')].filter((one) => !one.closest('[data-group-block]')).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((one) => one.textContent.replace(/(now|\d+(mo|[dwyhm])).*$/, '').trim()))
const picked = (c) => c.h.evaluate(() => [...document.querySelectorAll('[data-row][data-picked]:not([data-lifted] *)')].map((one) => one.textContent.replace(/(now|\d+(mo|[dwyhm])).*$/, '').trim()))
const memberTitles = async (c, name) => {
  const group = await named(c, name)
  const items = await c.v('items', 'article')
  return (group?.members ?? []).map((id) => items.find((one) => one.id === id)?.title)
}

// The first group's suggested name (Apple Intelligence, a stand-in here) arrives the moment you have named it yourself:
// the late answer that, on 22 Nov, overwrote "Memory" with "Memory Palaces" in 2 runs of 3. This launch only.
const AI = { HALIGTREE_QA_CAPS: 'ai', HALIGTREE_QA_GROUP_NAME: 'Memory Palaces', HALIGTREE_QA_GROUP_NAME_MS: 'typed' }
Object.assign(process.env, AI)
let c = process.env.ONLY ? null : await open()
for (const key of Object.keys(AI)) delete process.env[key]
if (c) try {
  await c.theme('light')
  await c.size(1100, 1000)
  for (const title of TITLES) {
    const id = await c.v('article:new')
    await c.v('item:save', id, { title, attribution: title.includes('primer') ? 'https://gwern.net/spaced-repetition' : null })
  }
  await articles(c)
  check('the list is in your own order, with no groups yet', (await groupsNow(c)).length === 0)
  // The hint, once, the first time the list is in your own order: the app's quiet line at the list's foot. Shown, it
  // counts as seen (kept-groups.tsx `seenOnShow`, the owner, 26 Nov: never again on the next list or folder).
  for (let i = 0; i < 20 && !(await c.h.locator('[data-hint-line="own-order"]').count()); i++) await c.h.waitForTimeout(100)
  check('a one-time hint says rows can be carried', (await c.h.locator('[data-hint-line="own-order"]').count()) === 1)

  // 1. Rested on the middle of a row: it lifts, a panel opens around it with room for the carried one, and the label says New folder.
  await carry(c, row(c, 'How memory palaces work'), row(c, 'Spaced repetition, a primer'), 0.5, {
    up: false,
    hold: async () => {
      await c.h.waitForTimeout(700)
      await frames(c, 'a-middle', 6, 40)
      check('over a row\'s middle, a preview of the group shows', await c.h.locator('[data-preview]').count() === 1)
      check('and the label says so, naming the row', (await said(c)) === 'New group', await said(c))
      check('and no insertion line', await c.h.locator('[data-drop-line]').count() === 0)
    }
  })
  // 2. Let go: the group forms, its row unfolding above with the name ready to write.
  await c.h.mouse.up()
  await frames(c, 'b-form', 7, 35)
  await c.h.waitForTimeout(300)
  let list = await groupsNow(c)
  check('let go there, a group of two forms', list.length === 1 && list[0].members.length === 2)
  const focused = await c.h.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  check('its name is being written, as the old group\'s was', focused === 'Group name', String(focused))
  await c.h.keyboard.type('Memory')
  await c.h.keyboard.press('Enter')
  await c.h.waitForTimeout(400)
  check('renamed in place', !!(await named(c, 'Memory')))
  // The suggestion came just after Enter: what you typed stays, and stays after a moment more.
  await c.h.waitForTimeout(600)
  check('a suggested name arriving late never replaces the one you typed', !!(await named(c, 'Memory')) && !(await named(c, 'Memory Palaces')), (await groupsNow(c)).map((one) => one.name).join(' | '))

  // 3. Near a row's edge: only the line, no preview, no lift.
  await carry(c, row(c, 'Interleaving beats blocking'), row(c, 'Reading list for October'), 0.1, {
    up: false,
    hold: async () => {
      await c.h.waitForTimeout(150)
      await frames(c, 'c-edge', 4, 40)
      check('near a row\'s edge, only a line shows', await c.h.locator('[data-drop-line]').count() === 1 && await c.h.locator('[data-preview]').count() === 0)
    }
  })
  await c.h.keyboard.press('Escape')
  await c.h.mouse.up()
  await c.h.waitForTimeout(400)

  // 4. Over the lower half of the group's row: Add to Memory, first in it. (In your own order the group stands where it
  // was made, among the rows, so its row's middle is the edge between above it and in it: the side kept from the way in.)
  await carry(c, row(c, 'The forgetting curve'), head(c, 'Memory'), 0.75, {
    hold: async () => {
      await c.h.waitForTimeout(200)
      check('over a group\'s row, the label offers to add to it', (await said(c)) === 'Add to Memory', await said(c))
      await frames(c, 'd-add', 3, 40)
    }
  })
  await c.h.waitForTimeout(600)
  check('and it joins', (await named(c, 'Memory'))?.members.length === 3)

  // 5. A note carried out of its group: the group closes over its place, and the label says Remove from Memory.
  // Onto a loose row made with the group's own (they stand together), so the way out is short and all in sight.
  await carry(c, row(c, 'How memory palaces work'), row(c, 'Notes on Zettelkasten'), 0.85, {
    hold: async () => {
      // Aimed again where the row has slid to once the group closed over the carried one's place: by where it was, the
      // pointer could land on a row that slid under it, and the label then named a different drop.
      await c.h.waitForTimeout(300)
      const there = await row(c, 'Notes on Zettelkasten').boundingBox()
      await c.h.mouse.move(there.x + 60, there.y + there.height * 0.85, { steps: 6 })
      await c.h.waitForTimeout(300)
      check('carried out, the label says it leaves', (await said(c)) === 'Remove from Memory', await said(c))
      await frames(c, 'e-out', 5, 40)
    }
  })
  await c.h.waitForTimeout(600)
  check('let go outside, it leaves the group', (await named(c, 'Memory'))?.members.length === 2)
  // ⌘Z puts it back.
  await c.h.keyboard.press('Meta+z')
  await c.h.waitForTimeout(700)
  check('⌘Z puts it back in', (await named(c, 'Memory'))?.members.length === 3)

  // 6. ⌘-click picks two; the menu speaks for both.
  await (await reach(c, 'Notes on Zettelkasten')).click({ modifiers: ['Meta'] })
  await (await reach(c, 'Reading list for October')).click({ modifiers: ['Meta'] })
  await c.h.waitForTimeout(250)
  await c.h.mouse.move(900, 700)
  await frames(c, 'f-picked', 1, 0)
  await (await reach(c, 'Reading list for October')).click({ button: 'right' })
  await c.h.waitForTimeout(250)
  // The copies sit under Copy: open it so its lines are read too.
  await c.h.locator('[data-slot="context-menu-content"] [role="menuitem"]', { hasText: /^Copy$/ }).hover().catch(() => {})
  await c.h.waitForTimeout(300)
  const lines = await c.h.locator('[data-slot="context-menu-content"] [role="menuitem"], [data-slot="context-menu-sub-content"] [role="menuitem"]').allTextContents()
  // Folders live in Folders since c7ca6d0a0: the two are kept in one by “Keep 2 in folder…”, and groups are offered apart.
  check('the menu speaks for the two picked', lines.some((one) => one.startsWith('Group 2 notes')) && lines.some((one) => one.startsWith('Keep 2 in folder…')) && lines.some((one) => one.startsWith('Duplicate 2 notes')) && lines.some((one) => one.startsWith('Copy 2 links')) && lines.some((one) => one.startsWith('Archive 2 notes')), lines.join(' | '))
  await frames(c, 'g-menu', 1, 0)
  await c.h.locator('[data-slot="context-menu-sub-trigger"]', { hasText: 'Move to group' }).hover()
  await c.h.waitForTimeout(350)
  const sub = await c.h.locator('[data-slot="context-menu-sub-content"] [role="menuitem"]').allTextContents()
  check('Move to group offers the group Memory, and no folder (a group is not a folder)', sub.join('|') === 'Memory', sub.join(' | '))
  await frames(c, 'h-submenu', 1, 0)
  // Escape only while a menu is open: one Escape too many clears the picks (the list's own Escape), and whether the
  // submenu and its menu shut on one press or two depends on timing.
  for (let i = 0; i < 3 && (await c.h.locator('[data-slot="context-menu-content"], [data-slot="context-menu-sub-content"]').count()); i++) {
    await c.h.keyboard.press('Escape')
    await c.h.waitForTimeout(200)
  }
  check('the two are still picked once the menu is shut', (await picked(c)).length === 2, JSON.stringify(await picked(c)))

  // 7. ⌘G (Figma's) groups the two picked, and its name is ready.
  await c.h.mouse.move(900, 700)
  await c.h.keyboard.press('Meta+g')
  await frames(c, 'i-ctrlcmdn', 6, 35)
  await c.h.waitForTimeout(300)
  list = await groupsNow(c)
  check('⌘G makes a group of the picked rows', list.length === 2 && list.some((one) => one.members.length === 2 && /^Group \d+$/.test(one.name)), JSON.stringify(list.map((one) => one.name)))
  check('with its name being written', (await c.h.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Group name')
  await c.h.keyboard.type('Reading')
  await c.h.keyboard.press('Enter')
  await c.h.waitForTimeout(400)

  await c.h.evaluate(() => window.addEventListener('pointermove', (event) => void (window.__pt = { x: event.clientX, y: event.clientY }), true))
  // 7b. Several picked move together. ⌘-click three, then carry one of them, ⇧ held down.
  await c.h.mouse.move(900, 700)
  await (await reach(c, "Mnemosyne's problem")).click({ modifiers: ['Meta'] })
  // ⌘-click each: the sandbox's own rows, dated from today, can fall between two of these, so a ⇧-click range would take them too.
  await (await reach(c, 'What The Matrix gets right')).click({ modifiers: ['Meta'] })
  await (await reach(c, 'Interleaving beats blocking')).click({ modifiers: ['Meta'] })
  await c.h.waitForTimeout(200)
  check('⌘-click picks three', (await picked(c)).length === 3, JSON.stringify(await picked(c)))
  await carry(c, row(c, 'What The Matrix gets right'), row(c, 'Spaced repetition, a primer'), 0.5, {
    shift: true,
    hold: async () => {
      await c.h.waitForTimeout(200)
      check('the picks survive the press', (await picked(c)).length === 3)
      check('carrying three, the label counts them', (await said(c)) === 'Add 3 to Memory', await said(c))
      const stack = await c.h.evaluate(() => {
        const ghost = document.querySelector('[data-ghost]')?.getBoundingClientRect()
        const badge = document.querySelector('[data-carried]')?.getBoundingClientRect()
        const fans = [...document.querySelectorAll('[data-fanned]')].map((one) => one.getBoundingClientRect())
        const room = document.querySelector('[data-drop-room]')
        return { fans: fans.length, pile: fans.every((one) => one.top > ghost.top && one.bottom > ghost.bottom && one.left > ghost.left && one.right < ghost.right), badgeBelow: !!badge && badge.top > ghost.bottom - 12 && Math.abs((badge.left + badge.width / 2) - (ghost.left + ghost.width / 2)) < 4, rows: Number(room?.getAttribute('data-drop-room')), roomHeight: room?.getBoundingClientRect().height, row: document.querySelector('[data-row]')?.getBoundingClientRect().height, picks: [...new Set([...document.querySelectorAll('[data-row][data-picked]')].map((one) => one.closest('[data-sortable-id]')))].reduce((sum, one) => sum + (one?.offsetHeight ?? 0), 0) }
      })
      // One look with one carried (18 Nov, the user's 22 and 27): a small pile under the card, and the room of the one in hand.
      check('three carried show as a small pile under the card, the count hanging under it', stack.fans === 2 && stack.pile && stack.badgeBelow, JSON.stringify(stack))
      check('and the room opened is one row, the others waiting in their places', stack.rows === 3 && Math.abs(stack.roomHeight - stack.row) < stack.row * 0.5, JSON.stringify(stack))
      await frames(c, 'p-stack-join', 4, 40)
      // Sideways, the card in hand follows the pointer (a touch late), and what letting go would do is unchanged.
      const before = await c.h.evaluate(() => ({ left: document.querySelector('[data-ghost]').getBoundingClientRect().left, at: window.__pt }))
      const was = await said(c)
      await c.h.mouse.move(before.at.x + 140, before.at.y, { steps: 6 })
      await c.h.waitForTimeout(500)
      const after = await c.h.evaluate(() => document.querySelector('[data-ghost]').getBoundingClientRect().left)
      check('carried, the card follows the pointer sideways too', Math.abs(after - before.left - 140) < 12, `${Math.round(before.left)} -> ${Math.round(after)}`)
      check('and moving sideways never changes where it would go', (await said(c)) === was, `${was} -> ${await said(c)}`)
      await c.h.mouse.move(before.at.x, before.at.y, { steps: 6 })
      await c.h.waitForTimeout(300)
    }
  })
  await c.h.waitForTimeout(700)
  let members = await memberTitles(c, 'Memory')
  // Just after the row they were let go on, in the order they are read.
  const on = members.indexOf('Spaced repetition, a primer')
  check('all three join the group, in their order', members.length === 6 && members.slice(on + 1, on + 4).join('|') === 'Interleaving beats blocking|What The Matrix gets right about choosing|' + "Mnemosyne's problem: how memory fades", members.join(' | '))
  check('and the picks are let go', (await picked(c)).length === 0)
  await c.h.keyboard.press('Meta+z')
  await c.h.waitForTimeout(800)
  check('one ⌘Z puts all three back', (await named(c, 'Memory'))?.members.length === 3)

  // 7c. Near an edge, the picked rows land there together, in their order.
  await (await reach(c, "Mnemosyne's problem")).click({ modifiers: ['Meta'] })
  await (await reach(c, 'What The Matrix gets right')).click({ modifiers: ['Meta'] })
  await carry(c, row(c, 'What The Matrix gets right'), row(c, 'Interleaving beats blocking'), 0.1, {
    hold: async () => (await c.h.waitForTimeout(200), await frames(c, 'q-stack-edge', 3, 40))
  })
  await c.h.waitForTimeout(700)
  const rows = await looseOrder(c)
  check('two picked rows move to the edge together', rows.slice(0, 3).join('|') === "What The Matrix gets right about choosing|Mnemosyne's problem: how memory fades|Interleaving beats blocking", rows.slice(0, 3).join(' | '))

  // 7d. Two picked in a group, carried out: both leave it.
  await (await reach(c, 'Spaced repetition, a primer')).click({ modifiers: ['Meta'] })
  await (await reach(c, 'The forgetting curve')).click({ modifiers: ['Meta'] })
  await carry(c, row(c, 'The forgetting curve'), row(c, 'Interleaving beats blocking'), 0.9, {
    hold: async () => {
      await c.h.waitForTimeout(200)
      check('carrying two out, the label counts them', (await said(c)) === 'Remove 2 from Memory', await said(c))
      await frames(c, 'r-stack-out', 3, 40)
    }
  })
  await c.h.waitForTimeout(700)
  // As it always did: a group left with one note comes apart, that note staying where it was.
  check('both leave, and the group, left with one, comes apart', !(await named(c, 'Memory')) && (await c.h.locator('[data-group-row]', { hasText: 'Memory' }).count()) === 0)
  await c.h.keyboard.press('Meta+z')
  await c.h.waitForTimeout(800)
  check('and one ⌘Z brings the group and all three back', (await named(c, 'Memory'))?.members.length === 3 && (await named(c, 'Memory'))?.name === 'Memory')

  // 7e. A row that is not picked goes alone, and the picks are let go.
  await (await reach(c, 'Interleaving beats blocking')).click({ modifiers: ['Meta'] })
  await carry(c, row(c, "Mnemosyne's problem"), row(c, 'Interleaving beats blocking'), 0.9)
  await c.h.waitForTimeout(700)
  const alone = await looseOrder(c)
  check('an unpicked row goes alone and the picks are let go', (await picked(c)).length === 0 && alone.slice(0, 3).join('|') === "What The Matrix gets right about choosing|Interleaving beats blocking|Mnemosyne's problem: how memory fades", alone.slice(0, 3).join(' | '))

  // 7f. Picked rows let go on the middle of a row outside any group: a new group of all of them.
  await (await reach(c, 'Interleaving beats blocking')).click({ modifiers: ['Meta'] })
  await (await reach(c, "Mnemosyne's problem")).click({ modifiers: ['Meta'] })
  await carry(c, row(c, "Mnemosyne's problem"), row(c, 'What The Matrix gets right'), 0.5, {
    hold: async () => {
      // A new folder only once the pointer has rested on the row.
      await c.h.waitForTimeout(900)
      check('over a lone row, the label says a group of three', (await said(c)).startsWith('New group of 3'), await said(c))
    }
  })
  await c.h.waitForTimeout(700)
  const fresh = (await groupsNow(c)).find((one) => one.name !== 'Memory' && one.name !== 'Reading')
  check('a new group of the target and both picked', fresh?.members.length === 3, String(fresh?.members.length))
  await c.h.keyboard.press('Escape')
  await c.h.keyboard.press('Meta+z')
  await c.h.waitForTimeout(800)
  check('and ⌘Z takes it apart again', (await groupsNow(c)).length === 2)

  // 7g. Reading holds two, and taking one out, by any way, leaves one: it comes apart, as a group always did; ⌘Z puts both back.
  const apart = async (how, take) => {
    await take()
    await c.h.waitForTimeout(900)
    const left = await memberTitles(c, 'Reading')
    // Archived, the note only steps out of sight: it is still the group's.
    check(`${how}: ${how === 'archived' ? 'the group stays, the archived note still its own' : 'the group comes apart, the other note staying'}`, how === 'archived' ? left.includes('Reading list for October') : !(await named(c, 'Reading')) && (await row(c, 'Reading list for October').count()) === 1, left.join(' | '))
    await c.h.keyboard.press('Meta+z')
    await c.h.waitForTimeout(900)
    const back = await named(c, 'Reading')
    check(`${how}: one ⌘Z brings both notes back`, back?.members.length === 2 && (await c.h.locator('[data-group-row]', { hasText: 'Reading' }).count()) === 1, JSON.stringify(back ?? null))
  }
  await apart('dragged out', async () => {
    await carry(c, row(c, 'Notes on Zettelkasten'), row(c, 'What The Matrix gets right'), 0.9, { hold: async () => (await c.h.waitForTimeout(200), await frames(c, 'z-dissolve-drag', 2, 40)) })
    await frames(c, 'z-dissolve-going', 5, 40)
  })
  await apart('Remove from group', async () => {
    await (await reach(c, 'Notes on Zettelkasten')).click({ button: 'right' })
    await c.h.waitForTimeout(250)
    await c.h.locator('[role="menuitem"]', { hasText: 'Remove from group' }).click()
  })
  await apart('archived', async () => {
    await (await reach(c, 'Notes on Zettelkasten')).click({ button: 'right' })
    await c.h.waitForTimeout(250)
    await c.h.locator('[role="menuitem"]', { hasText: /^Archive(Kept|$)/ }).click()
  })
  // And one row alone can never be a group.
  await c.h.mouse.move(900, 700)
  // The cursor on a row (j), nothing picked.
  await c.h.keyboard.press('j')
  await c.h.waitForTimeout(200)
  const count = (await groupsNow(c)).length
  await c.h.keyboard.press('Control+Meta+n')
  await c.h.waitForTimeout(500)
  check('⌃⌘N on one row makes no group', (await groupsNow(c)).length === count)
  // ⌃⌘N on a row asks which folder to keep it in (items-view.tsx `gatherNew`): Esc puts the picker away, nothing moved.
  // Left open, it stood over the list and every press after it waited on it (the restart's groups never got their colour).
  await c.h.keyboard.press('Escape')
  await c.h.waitForTimeout(300)
  await (await reach(c, 'Interleaving beats blocking')).click({ button: 'right' })
  await c.h.waitForTimeout(250)
  const single = await c.h.locator('[data-slot="context-menu-content"] [role="menuitem"]').allTextContents()
  check('one row\'s menu offers no new group of one', !single.some((one) => one.startsWith('New folder') || /^Group \d/.test(one)), single.join(' | '))
  await c.h.keyboard.press('Escape')
  await c.h.waitForTimeout(250)

  // 8. Colour from the menu, then ← and → on the group's row.
  await head(c, 'Memory').click({ button: 'right' })
  await c.h.waitForTimeout(250)
  await c.h.locator('[data-color-dot="blue"]').click()
  await c.h.waitForTimeout(300)
  await frames(c, 'j-colour', 1, 0)
  await c.h.keyboard.press('Escape')
  await c.h.waitForTimeout(300)
  check('coloured blue', (await named(c, 'Memory'))?.color === 'blue')
  await head(c, 'Memory').focus()
  await c.h.keyboard.press('ArrowLeft')
  await frames(c, 'j-fold', 6, 35)
  await c.h.waitForTimeout(300)
  check('← folds the group', (await head(c, 'Memory').getAttribute('aria-expanded')) === 'false')
  {
    // The number is the app's own count (data-count holds the number alone since 43f0d133e), its word beside it.
    const hd = head(c, 'Memory'), said = await hd.locator('[data-count]').evaluate((one) => `${one.getAttribute('data-count')} ${one.parentElement.textContent.replace(one.textContent, '').trim()}`)
    const [row, count] = await Promise.all([hd.boundingBox(), hd.locator('[data-count]').locator('..').boundingBox()])
    check('and its count shows on the right, in a folder\'s words', /^3 (pages|notes|gems)$/.test(said) && row.x + row.width - (count.x + count.width) < 48, `${said}, ${Math.round(row.x + row.width - (count.x + count.width))}px from the right`)
  }
  await c.h.keyboard.press('ArrowRight')
  await c.h.waitForTimeout(450)
  check('→ unfolds it', (await head(c, 'Memory').getAttribute('aria-expanded')) === 'true')

  // 9. Separate from the group's right-click menu, as the old one had it: chosen, it comes apart; ⌘Z puts it back.
  await head(c, 'Memory').click({ button: 'right' })
  await c.h.waitForTimeout(300)
  const line = c.h.locator('[data-group-separate-item]')
  // Its line says what Separate keeps under its name (281b46c40): "Separate" then "Its notes stay in the list".
  check('the menu offers Separate', /^Separate(Its |$)/.test((await line.textContent()) ?? ''), await line.textContent())
  await frames(c, 'k-x-hover', 1, 0)
  await line.click()
  await frames(c, 'l-separate', 8, 35)
  await c.h.waitForTimeout(600)
  check('Separate takes the group away and keeps its notes', !(await named(c, 'Memory')) && (await row(c, 'The forgetting curve').count()) === 1)
  await c.h.keyboard.press('Meta+z')
  await c.h.waitForTimeout(800)
  check('⌘Z puts the group back together', (await named(c, 'Memory'))?.members.length === 3)
  // Folded (a click on its row, as it always was), to see the fold kept after a restart.
  await head(c, 'Memory').click()
  await c.h.waitForTimeout(500)
} catch (error) {
  console.error(error)
  results.push(false)
}
if (c) await c.close()

// 10. A restart: names, colour, members and the fold kept. The hands. Then dark, and another sort.
c = process.env.ONLY ? null : await open(false)
if (c) try {
  await articles(c)
  const memory = await named(c, 'Memory')
  check('after a restart the groups are kept', memory?.color === 'blue' && memory.members.length === 3 && !!(await named(c, 'Reading')), JSON.stringify(await groupsNow(c)))
  check('and Memory is still drawn folded', (await row(c, 'The forgetting curve').count()) === 0)
  const rest = await row(c, 'Interleaving beats blocking').evaluate((el) => getComputedStyle(el).cursor)
  check('a row at rest shows the hand (it opens on a click)', rest === 'pointer', rest)
  // A faint grip at its left edge, as the pointer comes onto the row: from a pointer resting off the list.
  // Read in the page itself, timed from the pointer's own arrival: Playwright's hover() can take longer than the 400ms
  // wait under load, so an "early" read taken after it was sometimes already late (1 then 1).
  await c.h.mouse.move(5, 5)
  await c.h.waitForTimeout(400)
  const target = await row(c, 'Interleaving beats blocking').boundingBox()
  await c.h.evaluate(() => {
    window.__grip = null
    window.addEventListener('pointerover', (event) => {
      const grip = event.target instanceof Element ? event.target.closest('[data-sortable-id]')?.querySelector('[data-grip]') : null
      if (!grip || window.__grip) return
      const read = () => Number(getComputedStyle(grip).opacity)
      window.__grip = { early: null, late: null }
      setTimeout(() => (window.__grip.early = read()), 80)
      setTimeout(() => (window.__grip.late = read()), 800)
    })
  })
  await c.h.mouse.move(target.x + 120, target.y + target.height / 2)
  await c.h.waitForTimeout(1000)
  const { early, late } = await c.h.evaluate(() => window.__grip ?? { early: -1, late: -1 })
  // Since 7fbc72e46 (5 Nov) the grip shows as soon as the pointer is on the row, no longer after a 0.4 s rest.
  check('the grip comes in as soon as the pointer is on the row', early > 0.2 && late > 0.8, `${early} then ${late}`)
  await frames(c, 'grip-light', 1, 0)
  // The grip in the margin is the handle: the open hand over it.
  const gripCursor = await c.h.evaluate(() => { const g = document.querySelector('[data-sortable-id] [data-grip]'); return g ? getComputedStyle(g).cursor : 'no grip' })
  check('the grip shows the open hand', gripCursor === 'grab', gripCursor)
  // Pressed but not moved, as a click to open it: still the hand, not the closed one of a carry.
  const box = await row(c, 'Interleaving beats blocking').boundingBox()
  await c.h.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await c.h.mouse.down()
  const pressed = await c.h.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [box.x + box.width / 2, box.y + box.height / 2])
  await c.h.keyboard.press('Escape')
  await c.h.mouse.up()
  await c.h.waitForTimeout(400)
  check('a row pressed to open it keeps the hand', pressed === 'pointer', pressed)
  // That press opened it, as a click does: back to the list.
  await c.go('home')
  await articles(c)
  let carrying = ''
  let sprung = false
  await carry(c, row(c, 'Interleaving beats blocking'), head(c, 'Memory'), 0.15, {
    up: false,
    hold: async () => {
      carrying = await c.h.evaluate(() => getComputedStyle(document.querySelector("[data-carry-cursor]") ?? document.body).cursor)
      await c.h.waitForTimeout(800)
      sprung = (await head(c, 'Memory').getAttribute('aria-expanded')) === 'true'
    }
  })
  await c.h.keyboard.press('Escape')
  await c.h.mouse.up()
  await c.h.waitForTimeout(400)
  check('carrying shows a closed hand', carrying === 'grabbing', carrying)
  check('held over a folded group for a moment, it opens', sprung)

  await c.theme('dark')
  await c.size(1100, 760)
  await articles(c)
  await openAll(c)
  await carry(c, row(c, 'Interleaving beats blocking'), row(c, 'What The Matrix gets right'), 0.5, {
    up: false,
    hold: async () => (await c.h.waitForTimeout(250), await frames(c, 'a-middle-dark', 4, 40))
  })
  await c.h.keyboard.press('Escape')
  await c.h.mouse.up()
  await c.h.waitForTimeout(400)
  await carry(c, row(c, 'How memory palaces work'), row(c, 'What The Matrix gets right'), 0.85, {
    up: false,
    hold: async () => (await c.h.waitForTimeout(250), await frames(c, 'e-out-dark', 4, 40))
  })
  await c.h.keyboard.press('Escape')
  await c.h.mouse.up()
  await c.h.waitForTimeout(400)
  await head(c, 'Memory').hover()
  await c.h.waitForTimeout(350)
  await frames(c, 'n-hover-dark', 1, 0)
  // Several carried, in the dark: the stack at an edge, and the chip over a middle.
  await (await reach(c, 'Interleaving beats blocking')).click({ modifiers: ['Meta'] })
  await (await reach(c, 'What The Matrix gets right')).click({ modifiers: ['Meta'] })
  await carry(c, row(c, 'What The Matrix gets right'), row(c, "Mnemosyne's problem"), 0.1, { up: false, hold: async () => (await c.h.waitForTimeout(250), await frames(c, 's-stack-dark', 2, 40)) })
  await c.h.mouse.move(400, 300, { steps: 6 })
  const lone = await row(c, 'Spaced repetition, a primer').boundingBox()
  await c.h.mouse.move(lone.x + 60, lone.y + lone.height / 2, { steps: 12 })
  await c.h.waitForTimeout(300)
  await frames(c, 't-stack-join-dark', 2, 40)
  await c.h.keyboard.press('Escape')
  await c.h.mouse.up()
  await c.h.keyboard.press('Escape')
  await c.h.waitForTimeout(300)

  await c.h.evaluate(() => localStorage.setItem('view:article', JSON.stringify({ sort: 'newest', group: 'none', filter: {}, density: 'list' })))
  await c.h.reload()
  await c.h.waitForTimeout(1500)
  await articles(c)
  // In another sort the groups are still groups, kept together at the top, and nothing switches the sort. No group is
  // drawn as a chip; the page's own tabs (Pages, Gems, Recent: tab-chips.tsx under [data-list-tabs]) are not groups.
  const heads = await c.h.locator('[data-group-row]').count()
  const firstRows = await c.h.evaluate(() => [...document.querySelectorAll('[data-group-row], [data-row]:not([data-lifted] *)')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((one) => (one.hasAttribute('data-group-row') ? 'group' : 'row')))
  check('in another sort, groups still show as groups, at the top, with no chips', heads === 2 && firstRows[0] === 'group' && (await c.h.locator('[data-chip]:not([data-list-tabs] *)').count()) === 0, `${firstRows.slice(0, 4).join(',')} | chips ${await c.h.locator('[data-chip]:not([data-list-tabs] *)').count()} | heads ${heads}`)
  await c.h.mouse.move(900, 700)
  await frames(c, 'o-newest-dark', 1, 0)
  // The loose rows a press reaches: one drawn below the window's foot (or under the sandbox's notice there) was pressed
  // on the notice, or scrolled to, and the first loose row then sat above the window, so nothing was carried.
  // The list scrolled so the loose rows start mid-list (by its top edge it scrolls by itself while carrying), then the
  // last of them a press reaches carried to the first.
  await c.h.evaluate(() => [...document.querySelectorAll('[data-row]:not([data-lifted] *)')].find((one) => !one.closest('[data-group-block]'))?.scrollIntoView({ block: 'center' }))
  await c.h.waitForTimeout(400)
  const loose = await c.h.evaluate(() => [...document.querySelectorAll('[data-row]:not([data-lifted] *)')].filter((one) => { const box = one.getBoundingClientRect(); return !one.closest('[data-group-block]') && one.contains(document.elementFromPoint(box.left + 60, box.top + box.height / 2)) }).map((one) => one.textContent.slice(0, 16)))
  // A loose row carried to an edge between loose rows: it offers to move there in your own order, and Esc leaves the sort alone.
  await carry(c, row(c, loose[loose.length - 1]), row(c, loose[0]), 0.1, {
    up: false,
    hold: async () => (await c.h.waitForTimeout(200), await frames(c, 'o-edge-sorted', 1, 0), check('sorted, an edge between loose rows offers to switch to Custom order', (await c.h.locator('[data-drop-line]').count()) === 1 && (await said(c)) === 'Move here · Custom order', `${await c.h.locator('[data-drop-line]').count()} lines, says "${await said(c)}"`))
  })
  await c.h.keyboard.press('Escape')
  await c.h.mouse.up()
  await c.h.waitForTimeout(600)
  check('and the sort is still Newest', (await c.h.evaluate(() => JSON.parse(localStorage.getItem('view:article')).sort)) === 'newest')
  // Into a group by its middle still works, sorted or not.
  const grouped = (await groupsNow(c)).reduce((sum, one) => sum + one.members.length, 0)
  await openAll(c)
  // Onto the middle of the last row of the group just above it, both in sight: the first group's first row sat above
  // the window once the loose rows were scrolled to.
  await row(c, loose[0]).evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await c.h.waitForTimeout(400)
  await carry(c, row(c, loose[0]), c.h.locator('[data-group-block]').last().locator('[data-row]').last(), 0.5)
  await c.h.waitForTimeout(700)
  check('sorted, a row still joins a group, and the sort stays', (await c.h.evaluate(() => JSON.parse(localStorage.getItem('view:article')).sort)) === 'newest' && (await groupsNow(c)).reduce((sum, one) => sum + one.members.length, 0) === grouped + 1)
  // ⌥↓ while sorted some other way asks, and leaves the sort alone.
  await c.h.mouse.move(900, 700)
  await c.h.keyboard.press('j')
  await c.h.keyboard.press('Alt+ArrowDown')
  await c.h.waitForTimeout(400)
  const asked = await c.h.evaluate(() => document.body.textContent.includes('Moving rows needs “Custom order”'))
  check('⌥↓ in another sort asks to switch, and the sort stays', asked && (await c.h.evaluate(() => JSON.parse(localStorage.getItem('view:article')).sort)) === 'newest')
  await frames(c, 'p-ask-dark', 1, 0)

  // As tiles: each group a folder card; a click opens it in place with a chip back.
  const tilesView = async (patch) => {
    await c.h.evaluate((patch) => localStorage.setItem('view:article', JSON.stringify({ sort: 'newest', group: 'none', filter: {}, density: 'grid', ...patch })), patch)
    await c.h.reload()
    await c.h.waitForTimeout(1500)
    await articles(c)
    await c.h.mouse.move(900, 700)
  }
  await tilesView({})
  check('in a grid, each group is a folder card', (await c.h.locator('[data-folder]').count()) === 2)
  await frames(c, 'q-folders-dark', 1, 0)
  await c.h.locator('[data-folder]').first().click()
  await c.h.waitForTimeout(500)
  const insideTiles = await c.h.locator('button[data-row]').count()
  check('a folder opens in place, with a chip back', (await c.h.locator('[data-folder-back]').count()) === 1 && insideTiles >= 2 && insideTiles <= 4 && (await c.h.locator('[data-folder]').count()) === 0, `${insideTiles} tiles`)
  await frames(c, 'r-folder-open-dark', 1, 0)
  await c.h.locator('[data-folder-back]').click()
  await c.h.waitForTimeout(500)
  check('and the chip goes back to the folders', (await c.h.locator('[data-folder]').count()) === 2)
  await c.theme('light')
  await c.size(1100, 760)
  await tilesView({ density: 'small' })
  await frames(c, 's-folders-small-light', 1, 0)
  await tilesView({})
  await frames(c, 't-folders-light', 1, 0)
  // Grouped by date, the groups still show, first, above the date sections, as Finder's folders do. (Not by kind:
  // Writing's pages are all one kind, and one kind is drawn as no grouping at all, display.tsx.)
  await tilesView({ density: 'list', group: 'date' })
  const dated = await c.h.evaluate(() => ({ group: document.querySelector('[data-group-block]')?.getBoundingClientRect().top, head: document.querySelector('[data-group-head]')?.getBoundingClientRect().top }))
  check('grouped by date, the groups show first, above the date sections', dated.group !== undefined && dated.head !== undefined && dated.group < dated.head, JSON.stringify(dated))
  check('and no note sends you to the list view', (await c.h.locator('[data-groups-note]').count()) === 0)
  if (c.errors.length) console.log('errors:', c.errors.slice(0, 5))
  check('no errors in the page', !c.errors.some((one) => /PAGEERROR/.test(one)), c.errors.find((one) => /PAGEERROR/.test(one)) ?? '')
} catch (error) {
  console.error(error)
  results.push(false)
}
if (c) await c.close()

// 11. Ideas with a kind filter on, several groups, and rows the filter hides in
// and between them: every row and group row drawn apart from every other, in a
// light and a dark theme, before and after drags, with nothing left moved.
const overlaps = (c) => c.h.evaluate(() => {
  // The list's own rows only: a note open beside the list has rows of its own (its outline, its links) at the same
  // heights, which a check by height alone read as overlapping the list's. Two boxes overlap only across and down.
  const boxes = [...document.querySelectorAll('[data-row]:not([data-lifted] *), [data-group-row]:not([data-lifted] *)')]
    .filter((el) => !el.closest('[data-open]'))
    .map((el) => ({ name: el.textContent.slice(0, 24), box: el.getBoundingClientRect() })).filter((one) => one.box.height > 0)
  const bad = []
  const r = (b) => `[${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}]`
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].box, b = boxes[j].box
      if (a.top < b.bottom - 1 && b.top < a.bottom - 1 && a.left < b.right - 1 && b.left < a.right - 1) bad.push(`${boxes[i].name} ${r(a)} / ${boxes[j].name} ${r(b)}`)
    }
  // Panels: each group's apart from the next.
  const panels = [...document.querySelectorAll('[data-group-block]')].map((el) => el.getBoundingClientRect()).sort((a, b) => a.top - b.top)
  for (let i = 1; i < panels.length; i++) if (panels[i].top < panels[i - 1].bottom + 2) bad.push(`panels ${i - 1} and ${i} touch (${Math.round(panels[i].top - panels[i - 1].bottom)}px)`)
  // Nothing left moved once nothing is carried.
  for (const el of document.querySelectorAll('[data-sortable-id]')) if (el.style.transform && el.style.transform !== 'none') bad.push(`left moved: ${el.textContent.slice(0, 20)} ${el.style.transform}`)
  return bad
})
c = await open()
try {
  await c.h.evaluate(() => localStorage.setItem('view:nugget', JSON.stringify({ sort: 'manual', group: 'none', filter: { kind: ['note'] }, density: 'list' })))
  await c.theme('light')
  await c.size(1100, 760)
  const all = await c.v('items', 'nugget')
  const notes = all.filter((one) => one.kind === 'note' && !one.archivedAt)
  const others = all.filter((one) => one.kind !== 'note' && !one.archivedAt)
  console.log(`ideas: ${all.length}, notes on show: ${notes.length}`)
  // Three groups the way the hand makes them, each left as New group: two notes picked, ⌃⌘N, Escape.
  await c.go('nuggets')
  await c.h.waitForTimeout(800)
  const titleOf = (one) => one.title.slice(0, 18)
  for (let g = 0; g < 3; g++) {
    const shown = (await order(c)).filter(Boolean)
    const free = notes.filter((one) => shown.some((t) => t.startsWith(titleOf(one)))).filter((one) => true)
    const ungrouped = []
    const grouped = new Set((await c.v('groups', 'nugget')).flatMap((one) => one.members))
    for (const one of free) if (!grouped.has(one.id)) ungrouped.push(one)
    // By id: two notes can share a name (the sandbox's #learn-haligtree cards), and the other may be in a group already.
    const byId = (one) => c.h.locator(`button[data-row][data-id="${one.id}"]`).first()
    await byId(ungrouped[g * 1]).click({ modifiers: ['Meta'] })
    await byId(ungrouped[g * 1 + 2]).click({ modifiers: ['Meta'] })
    await c.h.keyboard.press('Meta+g')
    await c.h.waitForTimeout(500)
    await c.h.keyboard.press('Enter')
    await c.h.waitForTimeout(400)
  }
  // Rows the filter hides, inside the first group and between the groups, as a filter changed later would leave them.
  const unfiltered = async (on) => {
    await c.h.evaluate((on) => localStorage.setItem('view:nugget', JSON.stringify({ sort: 'manual', group: 'none', filter: on ? { kind: ['note'] } : {}, density: 'list' })), on)
    await c.h.reload()
    await c.h.waitForTimeout(1500)
    await c.go('nuggets')
    await c.h.waitForTimeout(800)
  }
  await unfiltered(false)
  // Two of them, far down the list (it draws only the rows near what shows): scrolled to, and moved by the menu, as a hand would from there.
  const hide = others.slice(0, 2)
  const reveal = async (title) => {
    await openAll(c)
    if (!(await row(c, title).count())) await c.h.evaluate(() => { const box = document.querySelector('[data-row]')?.closest('.overflow-y-auto'); if (box) box.scrollTop = 0 })
    for (let i = 0; i < 40 && !(await row(c, title).count()); i++) {
      await c.h.evaluate(() => { const box = document.querySelector('[data-row]')?.closest('.overflow-y-auto'); if (box) box.scrollTop += box.clientHeight * 0.8 })
      await c.h.waitForTimeout(120)
    }
    await row(c, title).scrollIntoViewIfNeeded()
  }
  const moveTo = async (title, down) => {
    await reveal(title)
    await row(c, title).click({ button: 'right' })
    await c.h.waitForTimeout(250)
    await c.h.locator('[data-slot="context-menu-sub-trigger"]', { hasText: 'Move to group' }).hover()
    await c.h.waitForTimeout(350)
    await c.h.keyboard.press('ArrowRight')
    await c.h.waitForTimeout(150)
    for (let i = 0; i < down; i++) await c.h.keyboard.press('ArrowDown')
    await c.h.keyboard.press('Enter')
    await c.h.waitForTimeout(700)
  }
  // Into the first group.
  await moveTo(titleOf(hide[0]), 0)
  // Between the groups: into the second, then out of it, which leaves it just after.
  await moveTo(titleOf(hide[1]), 1)
  await reveal(titleOf(hide[1]))
  await row(c, titleOf(hide[1])).click({ button: 'right' })
  await c.h.waitForTimeout(250)
  await c.h.locator('[role="menuitem"]', { hasText: 'Remove from group' }).click()
  await c.h.waitForTimeout(700)
  // Out of its group, it is a loose row just under the group it left: in your own order a group stands among the rows.
  check('a hidden row taken out of a group is loose, just under its group', await c.h.evaluate((id) => {
    const at = document.querySelector(`[data-row][data-id="${id}"]`)
    const lines = [...document.querySelectorAll('[data-group-block], [data-row]')].filter((one) => !one.parentElement?.closest('[data-group-block]'))
    const before = lines[lines.indexOf(at?.closest('[data-group-block]') ? null : at) - 1]
    return !!at && !!before?.matches('[data-group-block]')
  }, hide[1].id))
  await unfiltered(true)
  let groupsHere = await c.v('groups', 'nugget')
  check('a hidden row sits in the first group', groupsHere.some((one) => one.members.includes(hide[0].id)))
  const names = groupsHere.map((one) => one.name)
  check('three groups, each named apart', groupsHere.length === 3 && new Set(names).size === 3, JSON.stringify(names))
  await c.h.mouse.move(900, 700)
  await c.h.waitForTimeout(400)
  await frames(c, 'u-filtered-light', 1, 0)
  // Seen once at the start, the hint is not said again, here or after a restart.
  check('and once seen, the hint is not said again', (await c.h.locator('[data-hint-line="own-order"]').count()) === 0)
  // Renamed, the new name shows at once and the old never flashes back.
  const old = (await c.h.locator('[data-group-row]').first().textContent()).trim()
  // A click on a folder row opens it now (Finder's list view): F2 renames it in place.
  await c.h.locator('[data-group-row]').first().focus()
  await c.h.keyboard.press('F2')
  await c.h.waitForTimeout(200)
  await c.h.keyboard.press('Meta+a')
  await c.h.keyboard.type('Planets')
  await c.h.keyboard.press('Enter')
  const seenNames = []
  for (let i = 0; i < 25; i++) { seenNames.push((await c.h.locator('[data-group-row]').first().textContent()).trim()); await c.h.waitForTimeout(16) }
  check('a new name shows at once and stays', seenNames.every((one) => one.startsWith('Planets')), `${old} → ${[...new Set(seenNames)].join(' / ')}`)
  // Only a chip itself toggles a filter; no second way to clear beside them.
  const chipsBox = await c.h.locator('button[aria-pressed]').last().boundingBox()
  const filterBefore = await c.h.evaluate(() => localStorage.getItem('view:nugget'))
  await c.h.mouse.click(chipsBox.x + chipsBox.width + 60, chipsBox.y + chipsBox.height / 2)
  await c.h.waitForTimeout(300)
  check('a click beside the chips changes nothing', (await c.h.evaluate(() => localStorage.getItem('view:nugget'))) === filterBefore)
  check('no separate clear button beside the chips', (await c.h.locator('[aria-label="Clear the filters"]').count()) === 0)
  // A private row's eye and the group's × (Separate, shown while pointed at) sit on one right edge.
  await openAll(c)
  const firstGroup = c.h.locator('[data-group-block]').first()
  await c.v('private', 'nuggets', await firstGroup.locator('[data-row]').first().getAttribute('data-id'), true)
  await c.h.waitForTimeout(800)
  await firstGroup.locator('[data-group-row]').hover()
  await c.h.waitForTimeout(400)
  const columns = await c.h.evaluate(() => {
    const eye = [...document.querySelectorAll('[data-group-block] [data-row] .sr-only')].find((one) => one.textContent === 'Private')?.parentElement?.querySelector('svg')?.getBoundingClientRect()
    const count = document.querySelector('[data-group-block] [data-group-separate] svg')?.getBoundingClientRect()
    return eye && count ? { eye: eye.right, count: count.right } : null
  })
  check('the eye and the group\'s × end on one right edge', !!columns && Math.abs(columns.eye - columns.count) <= 2, JSON.stringify(columns))
  await frames(c, 'column-light', 1, 0)
  // Proof of what the old check flagged: rows of the note open beside the list, at the same heights as list rows.
  console.log('beside the list: ' + JSON.stringify(await c.h.evaluate(() => [...document.querySelectorAll('[data-open] [data-row]')].slice(0, 3).map((el) => { const b = el.getBoundingClientRect(); return `${el.textContent.slice(0, 24)} [${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}]` }))))
  console.log('list rows: ' + JSON.stringify(await c.h.evaluate(() => [...document.querySelectorAll('[data-row]')].filter((el) => !el.closest('[data-open]')).slice(0, 2).map((el) => { const b = el.getBoundingClientRect(); return `${el.textContent.slice(0, 24)} [${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}]` }))))
  let bad = await overlaps(c)
  check('with a filter on, no rows overlap and panels keep apart', bad.length === 0, bad.slice(0, 4).join('; '))
  // Drag a free note into the second group's middle row, and look at the gap.
  const second = c.h.locator('[data-group-block]').nth(1)
  const member = second.locator('[data-row]').first()
  const outside = (await order(c)).filter(Boolean)
  const loose = notes.find((one) => !groupsHere.some((g) => g.members.includes(one.id)) && outside.some((t) => t.startsWith(titleOf(one))))
  const before = await member.boundingBox()
  await carry(c, row(c, titleOf(loose)), member, 0.5, {
    hold: async () => {
      await c.h.waitForTimeout(250)
      const next = await second.locator('[data-row]').nth(1).boundingBox().catch(() => null)
      const rowHeight = before.height
      const lifted = await member.boundingBox()
      const gap = next ? next.y - (lifted.y + lifted.height) : 0
      check('the room opened is one row', Math.abs(gap - rowHeight) < rowHeight * 0.5, `${Math.round(gap)} vs a row of ${Math.round(rowHeight)}`)
      await frames(c, 'v-filtered-join-light', 2, 40)
    }
  })
  await c.h.waitForTimeout(900)
  bad = await overlaps(c)
  check('after the drop nothing is left moved or overlapping', bad.length === 0, bad.slice(0, 4).join('; '))
  // Edge drops through the groups, then fold and unfold each, then look again.
  const shownNow = (await order(c)).filter(Boolean)
  await carry(c, row(c, shownNow[shownNow.length - 1].slice(0, 18)), row(c, shownNow[1].slice(0, 18)), 0.1)
  await c.h.waitForTimeout(800)
  for (let i = 0; i < 3; i++) { await c.h.locator('[data-group-row]').nth(i).click(); await c.h.waitForTimeout(350) }
  for (let i = 0; i < 3; i++) { await c.h.locator('[data-group-row]').nth(i).click(); await c.h.waitForTimeout(350) }
  await c.h.mouse.move(900, 700)
  await c.h.waitForTimeout(400)
  bad = await overlaps(c)
  check('after edge drops and folds, still nothing overlaps', bad.length === 0, bad.slice(0, 4).join('; '))
  await frames(c, 'w-filtered-after-light', 1, 0)

  // A slow pass down the whole list with a row in hand, sampled every 16ms:
  // one ghost the whole way, and a group's panel lit the whole time the
  // pointer is within it.
  {
    // Folders shut again (they were opened to reach their notes), so loose rows are in view under them.
    for (let i = 0; i < 10; i++) {
      const open = c.h.locator('[data-group-row][aria-expanded="true"]').first()
      if (!(await open.count())) break
      await open.click()
      await c.h.waitForTimeout(250)
    }
    await c.h.mouse.move(900, 700)
    await c.h.waitForTimeout(300)
    // A loose row in view, near the bottom, to carry up and then down across every group.
    const loose = await c.h.evaluate(() => [...document.querySelectorAll('[data-row]:not([data-lifted] *)')].filter((one) => !one.closest('[data-group-block]')).map((one) => one.getBoundingClientRect()).filter((box) => box.bottom < innerHeight - 10 && document.elementFromPoint(box.x + 60, box.y + box.height / 2)?.closest('[data-row]')).pop())
    const from = { x: loose.x, y: loose.y, height: loose.height }
    const top = await c.h.locator('[data-group-block]').first().boundingBox()
    await c.h.mouse.move(from.x + 60, from.y + from.height / 2)
    await c.h.mouse.down()
    await c.h.mouse.move(from.x + 60, from.y + from.height / 2 - 10, { steps: 4 })
    await c.h.mouse.move(from.x + 60, top.y - 20, { steps: 10 })
    await c.h.waitForTimeout(200)
    // The carried card is a div[data-ghost] (kept-groups.tsx Ghost). A bare [data-ghost] also matched the empty-field
    // placeholders (ghost.tsx, a span), which come and go as the list redraws under the pointer: read as "another ghost".
    await c.h.evaluate(() => void (window.__ghost = document.querySelector('div[data-ghost]')))
    const started = await c.h.evaluate(() => ({ card: !!document.querySelector('div[data-ghost]'), spans: document.querySelectorAll('span[data-ghost]').length, carrying: getComputedStyle(document.querySelector("[data-carry-cursor]") ?? document.body).cursor }))
    console.log(`sweep start: ${JSON.stringify(started)}`)
    check('the sweep\'s drag has started: the carried card is there', started.card, JSON.stringify(started))
    let swapped = 0, dark = [], inside = null, since = 0, shots = 0
    for (let y = top.y - 20; y < 740; y += 3) {
      await c.h.mouse.move(from.x + 60, y)
      await c.h.waitForTimeout(16)
      const seen = await c.h.evaluate((y) => {
        const ghost = document.querySelector('div[data-ghost]')
        const block = [...document.querySelectorAll('[data-group-block]')].find((one) => { const box = one.getBoundingClientRect(); return y > box.top + 2 && y < box.bottom - 2 })
        // A folder has no box of its own now (children look like children): its panel lights only where a drop would
        // land, so within a folder the check is that letting go there is offered, and no other panel is lit.
        const landing = [...document.querySelectorAll('[data-group-block][data-landing]')].map((one) => one.dataset.groupBlock)
        const label = document.querySelector('[data-drag-label]')?.textContent ?? ''
        return { same: !!ghost && ghost === window.__ghost, group: block?.dataset.groupBlock ?? null, lit: landing.length <= 1 && (!!label || landing.length === 1) ? 1 : 0, label: `${label} | landing ${landing.join(',')}` }
      }, y)
      if (!seen.same) swapped++
      if (seen.group !== inside) (inside = seen.group, since = Date.now())
      else if (inside && Date.now() - since > 260 && seen.lit < 0.9) dark.push(`${Math.round(y)}: ${seen.lit} (${seen.label})`)
      if (inside && shots < 6 && Math.round(y) % 30 < 3) await frames(c, `y-sweep-${shots++}`, 1, 0)
    }
    await c.h.keyboard.press('Escape')
    await c.h.mouse.up()
    await c.h.waitForTimeout(400)
    check('one ghost the whole way down', swapped === 0, `${swapped} samples saw another`)
    check('within a folder, letting go is offered the whole time and at most one panel lights', dark.length === 0, dark.slice(0, 4).join('; '))
  }
  await c.theme('dark')
  await c.size(1100, 760)
  await c.go('nuggets')
  await c.h.waitForTimeout(900)
  await c.h.mouse.move(900, 700)
  bad = await overlaps(c)
  check('in the dark, nothing overlaps', bad.length === 0, bad.slice(0, 4).join('; '))
  await frames(c, 'x-filtered-dark', 1, 0)
  void others
} catch (error) {
  console.error(error)
  results.push(false)
}
await c.close()
const passed = results.filter(Boolean).length
console.log(`\n${passed}/${results.length} passed`)
process.exit(passed === results.length ? 0 : 1)
