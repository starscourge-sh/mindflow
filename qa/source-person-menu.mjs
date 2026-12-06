// An everyday user tidying the Sources page right-clicks a person's face: the menu ends as every kind's menu does,
// "Copy link" and then "Move to the Bin" (the menu pass, 27 Nov: a person's menu lacked both). Moving a person with
// several notes to the Bin asks first, sends their notes to the Bin and their face off the page, and Undo brings
// both back. "Copy link" is only read, never pressed: a probe never touches the clipboard.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox QA_SHOTS=dir node qa/source-person-menu.mjs
import { join } from 'path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 860 })
const { h, v } = c
const shots = process.env.QA_SHOTS
const waitFor = async (test, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await h.waitForTimeout(120)) if (await test()) return true; return false }
try {
  await c.go('sources')
  await h.waitForSelector('[data-people-grid] [data-face]', { timeout: 15000 })
  // A person with more than one note: the sure question is asked for them.
  const list = await v('sources')
  const person = list.find((one) => one.field === 'attribution' && one.count > 1 && !one.work && one.name !== 'Unattributed')
  check('the sandbox has a person with several notes', !!person, JSON.stringify(list.slice(0, 3)))
  const face = h.locator(`[data-people-grid] [data-face="${person.name}"]`)
  await face.scrollIntoViewIfNeeded()
  await face.click({ button: 'right' })
  await h.waitForSelector('[role=menu] [data-person-bin]')
  const lines = await h.evaluate(() => [...document.querySelectorAll('[role=menu] [role=menuitem]')].map((one) => one.textContent.trim()))
  check('the menu ends "Copy link", then "Move to the Bin", as every kind\'s does', lines.at(-1) === 'Move to the Bin' && lines.includes('Copy link') && lines.indexOf('Copy link') > lines.indexOf('Rename…'), lines.join(' | '))
  if (shots) await h.screenshot({ path: join(shots, 'person-menu.png') })
  await h.locator('[role=menu] [data-person-bin]').click()
  await h.waitForSelector('[role=alertdialog]')
  check('several notes: it asks first, naming how many', new RegExp(`${person.count} notes`).test(await h.locator('[role=alertdialog]').textContent()))
  if (shots) await h.screenshot({ path: join(shots, 'person-bin-sure.png') })
  await h.locator('[role=alertdialog] button', { hasText: 'Move to the Bin' }).click()
  const gone = await waitFor(async () => !(await h.locator(`[data-people-grid] [data-face="${person.name}"]`).count()))
  check('their face leaves the Sources page', gone)
  check('and their notes are in the Bin', !(await v('sources')).some((one) => one.field === 'attribution' && one.name === person.name))
  await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click()
  const back = await waitFor(async () => (await h.locator(`[data-people-grid] [data-face="${person.name}"]`).count()) > 0)
  check('Undo brings the person and every note back', back && (await v('sources')).find((one) => one.field === 'attribution' && one.name === person.name)?.count === person.count)
  // The owner, 6 Dec ("i want to know why i see these sources?", 35 faces under "Named, nothing kept yet", 30 of them
  // with every quote archived at once): a person whose notes are all archived goes into the Archive with them, and
  // comes back when one is restored. An everyday user archives the one quote from someone with a page of their own.
  const one = (await v('sources')).find((s) => s.field === 'attribution' && s.count === 1 && !s.work && s.name !== 'Unattributed')
  const gem = one && (await v('source', 'attribution', one.name))?.items?.[0]
  const table = gem?.type === 'capture' ? 'captures' : 'nuggets'
  check('the sandbox has a person with one note', !!gem, one?.name ?? 'none')
  if (gem) {
    await v('source:set', 'attribution', one.name, 'Read more of them.')
    await v('notes:archive', table, [gem.id], true)
    await c.go('home'); await c.go('sources'); await h.waitForTimeout(800)
    const shown = await h.evaluate((name) => [...document.querySelectorAll('[data-face]')].some((f) => f.getAttribute('data-face') === name), one.name)
    check('their one quote archived, they leave Sources, never "Named, nothing kept yet"', !shown && !(await v('sources')).some((s) => s.field === 'attribution' && s.name === one.name), one.name)
    await v('notes:archive', table, [gem.id], false)
    await c.go('home'); await c.go('sources'); await h.waitForTimeout(800)
    check('the quote restored, they are back among People', (await v('sources')).find((s) => s.field === 'attribution' && s.name === one.name)?.count === 1, one.name)
  }
  check('no errors on the page', !c.errors.length, c.errors.join(' | '))
} catch (error) {
  check('the run finished', false, error.stack.split('\n').slice(0, 3).join(' / '))
} finally {
  await c.close()
  done()
}
