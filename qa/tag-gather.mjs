// Gathering a tag's things into a folder (item 169; lib/folders.ts `gatherTag`), as an everyday person tidying up on
// the sandbox: on #cooking's page, ⋯ → "Keep all in a folder…" opens the one folder picker with the tag's name typed
// and picked, a new name typed over it makes that folder and moves every note with the tag in (said once, tasks said
// to stay in Tasks), and Undo takes them out and the folder away. Then from the other side: a folder's right-click
// "Gather a tag here…", the tag typed in the sheet, and the same things land in it. Frames to QA_SHOTS.
//
//   qa/run-one.sh out-x tag-gather QA_SHOTS=/some/folder
import { loadavg } from 'os'
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1180, height: 800 })
const { h, v } = c
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)
const said = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent?.trim()).filter(Boolean).join(' | '))
const until = async (ask) => { for (let i = 0; i < 50; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
const shot = async (name) => shots && c.both(`${shots}/${name}`)
const TAG = 'cooking'
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  const carried = await v('tag:read', TAG)
  const kept = carried.filter((one) => ['capture', 'nugget', 'article', 'question'].includes(one.type))
  const tasks = carried.filter((one) => one.type === 'task')
  check(`the sandbox has notes with #${TAG} (${kept.length}, and ${tasks.length} tasks)`, kept.length > 1, carried.map((one) => one.type))

  // 1. From the tag's page: ⋯ → "Keep all in a folder…".
  await c.send('tag', TAG)
  await h.waitForSelector('[data-tag-page]')
  await wait(600)
  await h.click('[data-tag-more]')
  await wait(250)
  await h.getByRole('menuitem', { name: 'Keep all in a folder…' }).click()
  const field = h.locator('[data-folder-picker] input')
  await field.waitFor()
  const typed = await field.evaluate((one) => ({ value: one.value, picked: one.selectionStart === 0 && one.selectionEnd === one.value.length }))
  check('the picker opens with the tag as a folder name, picked so typing replaces it', typed.value === TAG && typed.picked, typed)
  await shot('picker')
  await h.keyboard.type('Kitchen')
  await wait(200)
  check('typing over it offers the new folder “Kitchen”', /New folder “Kitchen”/.test((await h.locator('[data-folder-new-pick]').textContent().catch(() => '')) ?? ''))
  await h.keyboard.press('Enter')
  const notice = await until(async () => /into the new folder “Kitchen”/.test(await said()) && said())
  check('one notice says how many moved', !!notice && notice.includes(`Moved ${kept.length} `), notice)
  check(tasks.length ? 'and that the tasks stay in Tasks' : 'and says nothing of tasks (there are none)', !!notice && (tasks.length ? /stays? in Tasks/.test(notice) : !/in Tasks/.test(notice)), notice)
  const folder = (await v('folders')).find((one) => one.name === 'Kitchen')
  const inside = folder ? await v('folders:items', folder.id) : []
  check('every note with the tag is in the folder, and no task', !!folder && inside.length === kept.length && !inside.some((one) => one.type === 'task'), { folder: !!folder, inside: inside.length, kept: kept.length })
  check('they still carry the tag', (await v('tag:read', TAG)).length === carried.length)
  await shot('moved')

  // Undo, from the notice: out again, and the new folder gone.
  await h.locator('[role="status"] button', { hasText: 'Undo' }).first().click()
  await wait(700)
  check('Undo takes them out and the new folder away', !(await v('folders')).some((one) => one.name === 'Kitchen'))

  // 2. From the folder's side: right-click it in the sidebar, "Gather a tag here…", the tag typed in the sheet.
  const id = await v('folders:make', 'Recipes', null)
  await wait(900)
  const row = h.locator(`aside [data-side-folder="${id}"]`)
  await row.scrollIntoViewIfNeeded()
  await row.click({ button: 'right' })
  await wait(250)
  await h.getByRole('menuitem', { name: 'Gather a tag here…' }).click()
  await wait(400)
  await h.keyboard.type(TAG)
  await h.keyboard.press('Enter')
  await until(async () => /into “Recipes”/.test(await said()))
  const there = await v('folders:items', id)
  check('a folder\'s "Gather a tag here…" brings the same notes in', there.length === kept.length, { there: there.length, kept: kept.length })
  await shot('gathered')
} catch (error) {
  check(`ran to the end (${error.message.split('\n')[0]})`, false)
} finally {
  await c.close()
  done()
}
