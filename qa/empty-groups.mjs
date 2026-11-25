// An everyday user whose book comes through the folders' move with old groups inside an old folder: two that hold
// nothing, and one whose notes the move files in the folder (the group lifted out, its notes stayed). The owner,
// 25 Nov: "why did you keep these?" (three boxes saying "0 pages" over Writing). They also keep a group of their own,
// "Someday", coloured, that holds nothing yet. They open Writing: the move's empty boxes are gone, the group with
// notes shows inside its folder, and "Someday" stays with its name and colour, then and on every later open (the
// tidy runs once a book, only on what the move touched). Then they make a group of two pages, move one into a folder
// with "Keep in folder" (⇧⌘M): the group, left with one page, comes apart. ⌘Z brings both back: the page and its group.
//
//   qa/run-one.sh out-gate empty-groups QA_SHOTS=/tmp/shots
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const dir = process.env.QA_SHOTS ?? `${process.env.QA_DATA}/shots`
mkdirSync(dir, { recursive: true })
const results = []
const check = (name, ok, detail = '') => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`) }

const view = { sort: 'manual', group: 'none', filter: {}, density: 'list' }
const groupRow = (c, name) => c.h.locator('[data-group-row]', { hasText: name })
const groupsNow = async (c) => (await c.v('groups', 'article')).filter((one) => !one.folder)
const writing = async (c) => { await c.go('articles'); await c.h.waitForTimeout(800) }

let c
try {
  // 1. The book as it stood before the move, made through the app's own doors: an old Writing folder holding two
  //    empty groups and a group of three pages, and a group of their own at the top.
  c = await sandbox({ width: 1100, height: 900 })
  await c.h.evaluate((v) => localStorage.setItem('view:article', JSON.stringify(v)), view)
  const placed = await c.v('folders:of', 'nuggets')
  const loose = (await c.v('items', 'article')).filter((one) => !placed[one.id])
  const old = await c.v('groups:make', 'article', 'Old reading', null, true)
  const empty1 = await c.v('groups:make', 'article', 'Deep dives', old, false)
  const empty2 = await c.v('groups:make', 'article', 'Habits', old, false)
  const filled = await c.v('groups:make', 'article', 'Deep Dive', old, false)
  const mine = await c.v('groups:make', 'article', 'Someday', null, false)
  await c.v('groups:set', mine, { color: 'blue' })
  const three = loose.slice(0, 3).map((one) => one.id)
  await c.v('groups:place', three.map((id) => ({ id, group: filled })))
  check('set up: an old folder with three groups, and an empty group of their own', [empty1, empty2, filled, mine].every(Boolean))
  await c.close()

  // 2. The book opened again: the move runs; its empty groups are gone; the one with pages shows in its folder;
  //    their own empty group keeps its name and colour.
  c = await sandbox({ width: 1100, height: 900 })
  await c.v('folders:moved')
  const folder = (await c.v('folders')).find((one) => one.name === 'Old reading')
  const after = await groupsNow(c)
  check('the old folder is a folder now', !!folder)
  check('opened again, the two empty groups the move left are gone', !after.some((one) => one.name === 'Deep dives' || one.name === 'Habits'), after.map((one) => one.name).join(', '))
  check('the group with pages is kept, its pages with it', after.find((one) => one.name === 'Deep Dive')?.members.length === 3)
  check('their own empty group is kept, name and colour', after.find((one) => one.id === mine)?.color === 'blue', JSON.stringify(after.find((one) => one.id === mine)))
  // A group of one of their own, made now: it outlives the next open, as the tidy never runs twice.
  const lone = await c.v('groups:make', 'article', 'Lone', null, false)
  await c.v('groups:place', [{ id: loose[3].id, group: lone }])
  await c.close()
  c = await sandbox({ width: 1100, height: 900 })
  await c.v('folders:moved')
  const later = await groupsNow(c)
  check('on a later open, their own small groups are still there', later.some((one) => one.id === mine) && later.find((one) => one.id === lone)?.members.length === 1, later.map((one) => one.name).join(', '))
  await writing(c)
  await c.both(`${dir}/writing-top`)
  check('Writing shows none of the move\'s empty boxes', (await groupRow(c, 'Deep dives').count()) + (await groupRow(c, 'Habits').count()) === 0, await c.h.locator('[data-group-row]').allTextContents().then((t) => t.join(' | ')))
  // Opened from the sidebar, where the folder is a row of its own.
  await c.h.locator(`[data-side-folder="${folder?.id}"]`).first().click()
  await c.h.waitForTimeout(900)
  await c.both(`${dir}/writing-folder`)
  check(`inside “Old reading”, the group stands with its three pages`, (await groupRow(c, 'Deep Dive').count()) === 1)

  // 3. A group of two pages at the top; one kept in a folder (⇧⌘M): the group comes apart. ⌘Z: both back.
  await writing(c)
  const placedNow = await c.v('folders:of', 'nuggets')
  const two = (await c.v('items', 'article')).filter((one) => !placedNow[one.id]).slice(0, 2)
  const pair = await c.v('groups:make', 'article', 'Pair', null, false)
  await c.v('groups:place', two.map((one) => ({ id: one.id, group: pair })))
  await c.v('notes:order:set', 'article', ['g:' + pair, ...two.map((one) => one.id), ...(await c.v('notes:order', 'article')).filter((id) => id !== 'g:' + pair && !two.some((one) => one.id === id))])
  await c.h.waitForTimeout(800)
  check('the new group of two shows at the top', (await groupRow(c, 'Pair').count()) === 1)
  const last = c.h.locator('button[data-row]', { hasText: two[1].title || 'Untitled' }).first()
  await last.click({ modifiers: ['Meta'] })
  await c.h.keyboard.press('Shift+Meta+KeyM')
  await c.h.waitForTimeout(400)
  await c.h.keyboard.type(folder.name)
  await c.h.keyboard.press('Enter')
  await c.h.waitForTimeout(900)
  check('left with one page, the group comes apart', !(await groupsNow(c)).some((one) => one.id === pair) && (await groupRow(c, 'Pair').count()) === 0)
  check('its other page stays, loose at the top', (await c.h.locator('button[data-row]', { hasText: two[0].title || 'Untitled' }).count()) >= 1)
  await c.both(`${dir}/writing-apart`)
  await c.h.keyboard.press('Meta+KeyZ')
  await c.h.waitForTimeout(900)
  const back = (await groupsNow(c)).find((one) => one.id === pair)
  check('⌘Z: the group is back with both its pages', back?.members.length === 2, JSON.stringify(back?.members))
  check('and the page is out of the folder again', !(await c.v('folders:of', 'nuggets'))[two[1].id])
  check('and the group shows again', (await groupRow(c, 'Pair').count()) === 1)
  check('no errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} catch (error) {
  console.error(error)
  results.push(false)
}
if (c) await c.close()
const failed = results.filter((ok) => !ok).length
console.log(`\n${results.length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
