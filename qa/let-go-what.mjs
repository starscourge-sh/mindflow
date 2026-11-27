// Three journeys from the "deleted everything" essay (work list part 2, item 21), on a copy of the sandbox:
// 1. An everyday user on this month's page: "Let go" lists the gems kept long ago and never come back to, with an
//    honest count. They keep one, send the rest to the Bin in one move, see one notice, and Undo brings every one back.
// 2. A reader writes "Why I kept this" under a gem, presses ↵, and the line stays on the gem's page.
// 3. A power user on keys: ⌥⌘W makes the "What" note (pinned), pressed again goes back, pressed a third time opens
//    the same note, never a second one.
// Three gems are aged first (made and last looked at 200 days ago) through node:sqlite on the copy, before the app starts.
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()

const old = new Date(Date.now() - 200 * 86400000).toISOString()
const db = new DatabaseSync(join(process.env.QA_DATA, 'sandbox', 'haligtree.db'))
const aged = db.prepare("select id from nuggets where tier = 'nugget' and binned_at is null and private = 0 and coalesce(prompt, '') = '' and pinned_at is null order by created_at limit 3").all().map((row) => row.id)
for (const id of aged) db.prepare('update nuggets set created_at = ?, updated_at = ?, last_visited_at = null where id = ?').run(old, old, id)
db.prepare(`delete from note_opens where id in (${aged.map(() => '?').join(',')})`).run(...aged)
db.prepare(`delete from glosses where item_id in (${aged.map(() => '?').join(',')})`).run(...aged)
db.close()

const c = await sandbox({ width: 1300, height: 860 })
const { h, v, go } = c
const shots = process.env.QA_SHOTS
try {
  // 1. Let go on this month's page.
  const quiet = await v('let-go')
  check(`the book says ${quiet.total} gems never come back to, the 3 aged among them`, aged.every((id) => quiet.rows.some((row) => row.id === id)))
  await go('monthpage')
  const section = h.locator('[data-let-go="asking"]')
  await section.scrollIntoViewIfNeeded()
  check('"Let go" shows on this month\'s page', await section.isVisible())
  check('its count is the book\'s count', (await section.locator('p').first().innerText()).includes(`${quiet.total} gem`))
  if (shots) await c.both(`${shots}/let-go-asking`)
  const keepOne = aged[0]
  await section.locator(`[data-let-go-row="${keepOne}"] button`).click()
  check('a ticked row says "Kept"', (await section.locator(`[data-let-go-row="${keepOne}"] button`).innerText()) === 'Kept')
  const going = quiet.rows.length - 1
  const goButton = section.locator('[data-let-go-go]')
  check(`the button counts the ${going} that go`, (await goButton.innerText()).includes(String(going)) || going === 1)
  await goButton.click()
  await h.waitForTimeout(900)
  const notice = h.locator('[role="status"]', { hasText: 'moved to the Bin' }).first()
  check('one notice says how many went and how many stayed', await notice.isVisible())
  const bin = await v('bin:list')
  check('the others are in the Bin, the kept one is not', aged.slice(1).every((id) => bin.some((one) => one.id === id)) && !bin.some((one) => one.id === keepOne))
  check('the month says it is done', await h.locator('[data-let-go="done"]').isVisible())
  if (shots) await c.both(`${shots}/let-go-done`)
  await notice.getByRole('button', { name: 'Undo' }).click()
  await h.waitForTimeout(900)
  const after = await v('bin:list')
  check('Undo brings every one back out of the Bin', !aged.slice(1).some((id) => after.some((one) => one.id === id)))
  // Undo takes the keeping back too (f5494a119, 25 Nov): the month is as it was, the kept one asked about again.
  check('and Undo takes the keeping back: the kept one is asked about again', (await v('let-go')).rows.some((row) => row.id === keepOne))

  // 2. Why I kept this, on a gem's page.
  const gem = aged[1]
  await c.send('nugget', gem)
  await h.waitForTimeout(1200)
  await h.locator('[data-kept-why-add]').click()
  await h.keyboard.type('It names the fear I could not')
  await h.keyboard.press('Enter')
  await h.waitForTimeout(700)
  check('the line stands under the gem', (await h.locator('[data-kept-why-line]').innerText()).includes('could not'))
  check('it is kept with the gem', (await v('item', gem))?.keptWhy === 'It names the fear I could not')
  if (shots) await c.both(`${shots}/kept-why`)

  // 3. ⌥⌘W, the "What" note.
  await go('home')
  await h.keyboard.press('Alt+Meta+w')
  await h.waitForTimeout(1500)
  const what = (await v('settings')).whatNote
  check('⌥⌘W makes the What note and opens it', !!what && (await h.locator('[data-name-title], h1, [contenteditable]').first().isVisible()))
  check('it is pinned', !!(await v('item', what))?.pinnedAt)
  if (shots) await c.both(`${shots}/what-note`)
  await h.keyboard.press('Alt+Meta+w')
  await h.waitForTimeout(900)
  await h.keyboard.press('Alt+Meta+w')
  await h.waitForTimeout(900)
  check('pressed again later, the same note, never a second', (await v('settings')).whatNote === what && (await v('items', 'article')).filter((one) => one.title === 'What').length === 1)
  check('no page errors', !c.errors.some((one) => one.includes('PAGEERROR')))
} finally {
  await c.close()
}
done()
