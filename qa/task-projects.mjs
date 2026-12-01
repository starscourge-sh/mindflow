// Projects in Tasks (src/main/projects.ts, side-projects.tsx, projects-view.tsx), as a Todoist user meets them on the
// sandbox: make a project from Tasks' "Projects" tab and name it in place, pick three tasks and carry them onto it in
// the sidebar (⌘Z, then again), make a second project and nest the first in it by its menu's "Move to…", rename it in
// place on its own page, group two of its tasks with ⌘G and name the group, archive it and bring it back from the
// Projects tab. Projects nest one level: the parent page lists its sub-project as a row, "Move to…" never offers a
// sub-project, and a project holding one, put in another, is refused with the reason. ⌘Z along the way. Frames go to QA_SHOTS.
//
// Then a power user with thirty projects: ⌘A ⇧⌘M on a project's page moves all, "Merge into…", "Fold all".
//
//   cp -cR <seeded sandbox> <copy>
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/task-projects.mjs
import { loadavg } from 'os'
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1180, height: 800 })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
const said = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent?.trim()).filter(Boolean).join(' | '))
const shot = async (name) => shots && c.both(`${shots}/${name}`)
// Asked again until it holds (a save and its notice land a moment after the key), for at most 5 s.
const until = async (ask) => { for (let i = 0; i < 50; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
const menu = async (target, line) => {
  await target.click({ button: 'right' })
  await wait(250)
  await h.getByRole('menuitem', { name: line }).first().click()
  await wait(350)
}
const named = async (name) => (await c.v('projects')).find((one) => one.name === name)
const inProject = async (id) => (await c.v('tasks')).filter((task) => task.projectId === id).map((task) => task.id)
// The app's one carry: pressed, moved in small steps, rested, let go.
const carry = async (from, to, { rest = 250 } = {}) => {
  // The sidebar is taller than the window: the row carried onto is brought into sight first, as a person scrolls to it,
  // or the pointer is let go over whatever row sits there instead.
  await to.scrollIntoViewIfNeeded()
  await from.scrollIntoViewIfNeeded()
  await wait(300)
  const a = await from.boundingBox()
  const b = await to.boundingBox()
  await h.mouse.move(a.x + 40, a.y + a.height / 2)
  await h.mouse.down()
  for (let i = 1; i <= 14; i++) await (h.mouse.move(a.x + 40 + (b.x + 40 - a.x - 40) * (i / 14), a.y + a.height / 2 + (b.y + b.height / 2 - a.y - a.height / 2) * (i / 14)), wait(30))
  await wait(rest)
  if (shots) await h.screenshot({ path: `${shots}/carry-${Date.now()}.png` })
  await h.mouse.up()
  await wait(600)
}
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  // Tasks' tabs end with "Projects": a first-timer's way in. A new project is named where it appears.
  await c.go('alltasks')
  await h.locator('[data-list-tabs]').getByText('Projects', { exact: true }).click()
  await wait(700)
  check('the Projects tab opens the projects page', await h.locator('[data-projects-page]').isVisible())
  await h.locator('[data-projects-first], [data-projects-new]').first().click()
  const field = h.locator('[data-projects-page] input[data-folder-name]').first()
  check('a new project is named in place, never a form', await until(() => field.isVisible()))
  await field.fill('Thesis')
  await h.keyboard.press('Enter')
  const thesis = await until(() => named('Thesis'))
  check('it is made, a favorite, and under Tasks in the sidebar', !!thesis?.starred && (await until(() => h.locator(`aside [data-project-row="${thesis?.id}"]`).isVisible())))
  await shot('projects-tab')

  // Three tasks picked on All (⌘-click) and carried onto the project in the sidebar: all three move, said once.
  await c.go('alltasks')
  const rows = h.locator('[data-task-row] [data-row]')
  const ids = await rows.evaluateAll((all) => all.slice(0, 3).map((one) => one.getAttribute('data-id')))
  for (let i = 0; i < 3; i++) await rows.nth(i).click({ modifiers: ['Meta'] })
  // Pressed on its words (the row's own button), as a person grabs a task, never on the tick's margin.
  await carry(rows.nth(2), h.locator(`aside [data-project-row="${thesis.id}"]`))
  check('three picked tasks carried onto a project move into it', await until(async () => (await inProject(thesis.id)).length === 3), JSON.stringify(await inProject(thesis.id)))
  check('said once, with the count', /Moved 3 tasks to Thesis/.test(await said()), await said())
  await h.keyboard.press('Meta+z')
  check('⌘Z takes all three back out', await until(async () => (await inProject(thesis.id)).length === 0))
  await c.v('projects:file', ids, thesis.id)
  check('the sidebar counts its open tasks', await until(async () => (await h.locator(`aside [data-project-row="${thesis.id}"] [data-count]`).textContent().catch(() => '')) === '3'))

  // A second project from ⌘K's "New project"; Thesis moved into it with its menu's "Move to…" (the one picker).
  await c.v('projects:make', 'Work', null)
  const work = await until(() => named('Work'))
  await menu(h.locator(`aside [data-project-row="${thesis.id}"]`), 'Move to…')
  check('"Move to…" opens the one picker, for projects', await h.locator('[data-project-picker]').isVisible())
  await h.keyboard.type('Work')
  await wait(200)
  await h.keyboard.press('Enter')
  check('Thesis is inside Work', await until(async () => (await named('Thesis'))?.parent === work.id))
  // One list for the whole tree (side-projects.tsx): Thesis is the row right after Work, stepped in on Work's trunk.
  check('drawn as a tree under Work, on its trunk', await until(() => h.evaluate(([w, t]) => {
    const row = document.querySelector(`aside [data-project-row="${w}"]`)?.closest('[data-sortable-id]')
    const next = row?.parentElement?.nextElementSibling ?? row?.nextElementSibling
    return !!next?.querySelector(`[data-project-twig] [data-project-row="${t}"]`)
  }, [work.id, thesis.id])))
  await shot('nested')
  await h.keyboard.press('Meta+z')
  check('⌘Z takes it back out to the top', await until(async () => !(await named('Thesis'))?.parent))
  await c.v('projects:nest', thesis.id, work.id)

  // Its own page: the name large over the list, renamed in place with a press on it.
  await h.locator(`aside [data-project-row="${thesis.id}"]`).click()
  await wait(800)
  check('its page shows its name apart, over its tasks', (await h.locator('[data-project-title]').textContent()) === 'Thesis' && (await h.locator('[data-task-row]').count()) === 3)
  check('under its name: where it sits, and what is open', (await h.locator('[data-project-parent]').textContent())?.trim() === 'Work' && /3 open/.test((await h.locator('[data-project-counts]').textContent()) ?? ''))
  // A sub-project holds no projects (PROJECT_DEPTH 2): no "New sub-project" on its page or in its menu.
  check('a sub-project offers no "New sub-project"', (await h.locator('[data-sub-project-new]').count()) === 0)
  await h.locator('[data-project-head-more]').click()
  await wait(250)
  check('nor in its menu', (await h.getByRole('menuitem', { name: 'New sub-project' }).count()) === 0)
  await h.keyboard.press('Escape')
  await h.locator('[data-project-title] button').click()
  await h.locator('input[data-project-title-name]').fill('Dissertation')
  await h.keyboard.press('Enter')
  check('renamed in place', await until(async () => (await c.v('projects')).find((one) => one.id === thesis.id)?.name === 'Dissertation'))
  await h.keyboard.press('Meta+z')
  check('⌘Z puts the old name back', await until(async () => (await c.v('projects')).find((one) => one.id === thesis.id)?.name === 'Thesis'))
  await shot('project-page')

  // Work's page: Thesis as a sub-project row (its mark, name, what is open), a press on it goes down, its parent link back up.
  // Work holds no tasks of its own: its empty line says so in the column, under the field, and points at the row above.
  await h.locator('[data-project-parent]').click()
  await wait(800)
  const sub = h.locator(`[data-sub-project="${thesis.id}"]`)
  check('the parent page lists the sub-project as its own row', await until(() => sub.isVisible()) && /Thesis.*3 open/.test((await sub.textContent()) ?? ''))
  check('its empty line sits under the add field and names the sub-project', await h.evaluate(() => {
    const empty = document.querySelector('[data-project-empty]')
    const field = document.querySelector('form.list-box')
    if (!empty || !field) return false
    const gap = empty.getBoundingClientRect().top - field.getBoundingClientRect().bottom
    return gap >= 0 && gap < 48 && /1 sub-project above/.test(empty.textContent ?? '')
  }))
  await shot('parent-page')
  // A first-timer tries to put a project inside a sub-project: "Move to…" offers only top projects, and Work, which
  // holds Thesis, put into another project is refused with the reason, nothing moved.
  await c.v('projects:make', 'Errands', null)
  const errands = await until(() => named('Errands'))
  const errandsRow = h.locator(`aside [data-project-row="${errands.id}"]`)
  await errandsRow.scrollIntoViewIfNeeded()
  await menu(errandsRow, 'Move to…')
  check('"Move to…" for a project lists no sub-project', (await h.locator(`[data-project-picker] [data-folder-pick="${thesis.id}"]`).count()) === 0 && (await h.locator(`[data-project-picker] [data-folder-pick="${work.id}"]`).count()) === 1)
  await h.keyboard.press('Escape')
  await wait(250)
  const workRow = h.locator(`aside [data-project-row="${work.id}"]`)
  await workRow.scrollIntoViewIfNeeded()
  await menu(workRow, 'Move to…')
  await h.keyboard.type('Errands')
  await wait(200)
  await h.keyboard.press('Enter')
  check('a project holding a sub-project, put inside another, is refused with the reason', await until(async () => /holds projects of its own/.test(await said())), await said())
  check('and nothing moved', !(await named('Work'))?.parent && (await named('Thesis'))?.parent === work.id)
  await sub.click()
  await wait(800)

  // Two of its tasks picked and grouped with ⌘G, the group named on its heading.
  const here = h.locator('[data-task-row] [data-row]')
  await here.nth(0).click({ modifiers: ['Meta'] })
  await here.nth(1).click({ modifiers: ['Meta'] })
  await h.keyboard.press('Meta+g')
  const groupName = h.locator('input[data-task-group-name]')
  check('⌘G makes a group, named in place on its heading', await until(() => groupName.isVisible()))
  await groupName.fill('Chapter one')
  await h.keyboard.press('Enter')
  const group = await until(async () => (await c.v('projects:groups')).find((one) => one.name === 'Chapter one'))
  check('the group holds the two, in the project', !!group && group.project === thesis.id && (await c.v('tasks')).filter((task) => task.taskGroup === group.id).length === 2)
  check('its heading leads the list', await until(() => h.evaluate((id) => !!document.querySelector(`[data-task-group="${id}"]`), group?.id)))
  await shot('grouped')
  await h.keyboard.press('Escape')
  await h.keyboard.press('Meta+z')
  check('⌘Z lets the group go', await until(async () => !(await c.v('tasks')).some((task) => task.taskGroup === group?.id)))

  // Archived from its row's menu: out of the sidebar, kept; brought back from the Projects tab's "Archived".
  await menu(h.locator(`aside [data-project-row="${work.id}"]`), 'Archive project')
  check('archived, Work leaves the sidebar', await until(async () => (await h.locator(`aside [data-project-row="${work.id}"]`).count()) === 0))
  check('its tasks are kept', (await inProject(thesis.id)).length === 3)
  await c.go('projects')
  await h.locator('[data-projects-archived]').click()
  await wait(300)
  await menu(h.locator(`[data-projects-tree][data-archived] [data-project-row="${work.id}"]`), 'Bring back from the archive')
  check('brought back, it is in the sidebar again', await until(() => h.locator(`aside [data-project-row="${work.id}"]`).isVisible()))
  await shot('archive')

  // Folders hold no tasks now: a task's menu offers "Move to project…", never "Keep in folder…".
  await c.go('alltasks')
  await h.locator('[data-task-row]').first().click({ button: 'right' })
  await wait(250)
  await h.getByRole('menuitem', { name: 'Move to…' }).hover(); await wait(400)
  check('a task offers "Move to project…" and not "Keep in folder…"', (await h.getByRole('menuitem', { name: 'Move to project…' }).count()) === 1 && (await h.getByRole('menuitem', { name: 'Keep in folder…' }).count()) === 0)
  await h.keyboard.press('Escape')

  // A power user with thirty projects (25 Nov, "projects at scale"): on a project's page of 30 tasks, ⌘A then ⇧⌘M moves
  // every one, not only the rows drawn on screen (it moved nothing); the picker finds a project among thirty by typing;
  // one notice with Undo. Then "Merge into…" from a project's menu, and "Fold all" on the Projects tab.
  const many = []
  for (let i = 1; i <= 30; i++) many.push(await c.v('projects:make', `Area ${String(i).padStart(2, '0')}`, null))
  const pile = await c.v('projects:make', 'Odd jobs', null)
  const chores = []
  for (let i = 1; i <= 30; i++) chores.push((await c.v('task:add', `Errand number ${i}`)).id)
  await c.v('projects:file', chores, pile)
  await c.send('project', pile); await wait(1500)
  await h.locator(`[data-task-row][data-id="${chores[0]}"] [data-title]`).first().click(); await wait(400)
  await h.keyboard.press('Escape'); await wait(200)
  await h.keyboard.press('Meta+a'); await wait(400)
  await h.keyboard.press('Shift+Meta+m'); await wait(500)
  check('⌘A then ⇧⌘M on a project\'s page opens "Move to project"', await h.locator('[data-project-picker]').isVisible())
  await h.keyboard.type('Area 27', { delay: 20 }); await wait(400)
  const first = await h.evaluate(() => document.querySelector('[data-project-picker] [data-folder-pick]')?.getAttribute('data-folder-pick'))
  check('typing finds one project among thirty, first', first === many[26], `first ${first}`)
  await h.keyboard.press('Enter')
  const inArea = async () => (await c.v('tasks')).filter((one) => one.projectId === many[26]).length
  check('all 30 picked tasks move, not only those drawn', await until(async () => (await inArea()) === 30), `${await inArea()} moved`)
  check('one notice, with Undo', /30/.test(await said()) && (await h.getByRole('button', { name: /^Undo/ }).count()) >= 1, await said())
  // Merge: "Area 27" into "Area 28" from its menu; its tasks go too; Undo brings it back with them.
  await c.go('alltasks'); await h.locator('[data-list-tabs]').getByText('Projects', { exact: true }).click(); await wait(900)
  await menu(h.locator(`[data-projects-page] [data-project-row="${many[26]}"]`).first(), 'Merge into…')
  check('"Merge into…" opens the picker for projects', await h.locator('[data-project-picker]').isVisible())
  await h.keyboard.type('Area 28', { delay: 20 }); await wait(400)
  await h.keyboard.press('Enter')
  check('merged: its 30 tasks are in the other, and it is gone', await until(async () => (await c.v('tasks')).filter((one) => one.projectId === many[27]).length === 30 && !(await c.v('projects')).some((one) => one.id === many[26])))
  await h.getByRole('button', { name: /^Undo/ }).first().click()
  check('Undo brings it back with its tasks', await until(async () => (await inArea()) === 30 && (await c.v('projects')).some((one) => one.id === many[26])))
  // Fold all: a project holding another folds, and opens again.
  await c.v('projects:nest', many[1], many[0]); await wait(600)
  const fold = h.locator('[data-projects-fold-all]')
  await fold.click(); await wait(500)
  check('"Fold all" folds every project that holds others', await until(async () => !!(await c.v('projects')).find((one) => one.id === many[0])?.folded))
  await fold.click(); await wait(500)
  check('pressed again, it opens them', await until(async () => !(await c.v('projects')).find((one) => one.id === many[0])?.folded))
  const errors = c.errors.filter((one) => !/ERR_FILE_NOT_FOUND|status of 404/.test(one))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
