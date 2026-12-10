// ">" files a task as "#" tags it (lib/place-rows.tsx): the same list, keys and look as the "#" list, headed "Projects".
// Journey 1, a power user in quick capture: "#todo pay reg fee tomorrow >adm", ↵ takes Admin from the list, the chip
// wears Admin's colour (never grey), ⌘↵ sends: the task is in Admin with tomorrow's date, ">adm" not in its name.
// Journey 2, an everyday user on Tasks' add line: ">garden" finds nothing, the last row offers "New project “Garden”",
// ↵ makes it (said, with Undo), the words "water the beans" follow, ↵ adds: the task is in Garden.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 [QA_SHOTS=<dir>] node qa/file-mark.mjs
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 760 })
const { page, h, both } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = (name, target) => (process.env.QA_SHOTS ? both(join(process.env.QA_SHOTS, `file-mark-${name}`), target) : undefined)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
// Asked again until it holds, for at most 5 s.
const until = async (ask) => { for (let i = 0; i < 50; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
const task = (title) => c.v('tasks').then((all) => all.find((one) => one.title === title))
const project = (name) => c.v('projects').then((all) => all.find((one) => one.name === name))
const listOf = (target) => target.evaluate(() => {
  const menu = document.querySelector('.tiptap-suggestion-popup .tiptap-slash-menu')
  return menu ? { group: menu.querySelector('.tiptap-slash-menu-group')?.textContent ?? '', rows: [...menu.querySelectorAll('button')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()) } : null
})

try {
  const admin = await c.v('projects:make', 'Admin', null)
  await c.v('projects:set', admin, { color: 'green' })

  // 1. Quick capture, on keys only.
  await h.evaluate(() => window.api.showPrompt())
  await page.waitForSelector(EDITOR, { state: 'visible' })
  await page.click(EDITOR)
  await page.keyboard.type('#todo pay reg fee tomorrow >adm', { delay: 25 })
  const boxList = await until(() => listOf(page))
  check('">" opens the "#" list, headed Projects, Admin in it with its count', boxList?.group === 'Projects' && boxList.rows.some((one) => /^Admin\s*\d+ open$/.test(one)), JSON.stringify(boxList))
  await shot('box-list', page)
  await page.keyboard.press('Enter')
  await wait(400)
  const chip = await page.$eval('[data-box-token="folder"]', (one) => ({ text: one.textContent, color: one.getAttribute('data-token-color') })).catch(() => null)
  check('↵ writes ">Admin", lit in Admin’s own colour, not grey', chip?.text === '>Admin' && chip.color === 'green', JSON.stringify(chip))
  await page.keyboard.press('Meta+Enter')
  const paid = await until(() => task('pay reg fee'))
  check('sent: the task is in Admin, dated, and ">adm" is not in its name', paid?.projectId === admin && !!paid.dueAt, JSON.stringify(paid && { projectId: paid.projectId, dueAt: paid.dueAt, title: paid.title }))

  // 2. Tasks' add line, a project that is not there yet.
  await c.go('alltasks')
  const field = h.locator('form [data-task-input]').first()
  await field.click()
  await h.keyboard.type('>garden', { delay: 25 })
  const fresh = await until(() => listOf(h))
  check('nothing fits: the last row offers to make it', fresh?.rows.at(-1) === 'New project “Garden”', JSON.stringify(fresh))
  await shot('tasks-new', h)
  await h.keyboard.press('Enter')
  const garden = await until(() => project('Garden'))
  check('↵ makes the project, said with Undo', !!garden && /Made the project “Garden”/.test(await h.locator('[role="status"]').allTextContents().then((all) => all.join(' | '))))
  await h.keyboard.type('water the beans', { delay: 20 })
  await h.keyboard.press('Enter')
  const beans = await until(() => task('water the beans'))
  check('the task lands in the new project, the mark not in its name', beans?.projectId === garden?.id, JSON.stringify(beans && { projectId: beans.projectId, title: beans.title }))
  check('no page errors', !c.errors.length, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
