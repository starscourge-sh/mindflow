// An everyday user whose book came through the folders' move (19 Nov) with old groups left in Writing: two that
// hold nothing, and one whose notes all live in a folder (the move lifted the group out, its notes stayed). The owner,
// 25 Nov: "why did you keep these?" (three boxes saying "0 pages" over Writing). They open Writing: no empty boxes;
// the group with notes shows inside its folder. Then they make a group of two pages, move one into a folder with
// "Keep in folder" (⇧⌘M): the group, left with one page, comes apart. ⌘Z brings both back: the page and its group.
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
let folder
try {
  // 1. The book as the move left it, made through the app's own doors.
  c = await sandbox({ width: 1100, height: 900 })
  await c.h.evaluate((v) => localStorage.setItem('view:article', JSON.stringify(v)), view)
  const folders = (await c.v('folders')).filter((one) => !one.archived && !one.parent)
  folder = folders.find((one) => one.name === 'History') ?? folders[0]
  const placed = await c.v('folders:of', 'nuggets')
  const loose = (await c.v('items', 'article')).filter((one) => !placed[one.id])
  const empty1 = await c.v('groups:make', 'article', 'Deep dives', null, false)
  const empty2 = await c.v('groups:make', 'article', 'Habits', null, false)
  const filled = await c.v('groups:make', 'article', 'Deep Dive', null, false)
  const three = loose.slice(0, 3).map((one) => one.id)
  await c.v('groups:place', three.map((id) => ({ id, group: filled })))
  await c.v('folders:file', three.map((id) => ({ type: 'article', id })), folder.id)
  const order = await c.v('notes:order', 'article')
  await c.v('notes:order:set', 'article', ['g:' + empty1, 'g:' + empty2, 'g:' + filled, ...order])
  check('set up: three old groups, one holding three pages kept in a folder', (await groupsNow(c)).length === 3 && (await c.v('folders:of', 'nuggets'))[three[0]] === folder.id)
  await c.close()

  // 2. The book opened again: the empty groups are gone; the one with pages shows in its folder, never at the top.
  c = await sandbox({ width: 1100, height: 900 })
  const after = await groupsNow(c)
  check('opened again, the two empty groups are gone from the book', !after.some((one) => one.name === 'Deep dives' || one.name === 'Habits'), after.map((one) => one.name).join(', '))
  check('the group with pages is kept, its pages with it', after.find((one) => one.name === 'Deep Dive')?.members.length === 3)
  await writing(c)
  await c.both(`${dir}/writing-top`)
  check('Writing shows no group box at its top', (await c.h.locator('[data-group-row]').count()) === 0, await c.h.locator('[data-group-row]').allTextContents().then((t) => t.join(' | ')))
  // Opened from the sidebar, where the folder is a row of its own.
  await c.h.locator(`[data-side-folder="${folder.id}"]`).first().click()
  await c.h.waitForTimeout(900)
  await c.both(`${dir}/writing-folder`)
  check(`inside “${folder.name}”, the group stands with its three pages`, (await groupRow(c, 'Deep Dive').count()) === 1)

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
