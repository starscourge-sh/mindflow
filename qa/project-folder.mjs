// A project's working folder (main/projects.ts, folder-view.tsx, projects-view.tsx, project-board.tsx), as a student
// meets it: a "Thesis" folder of chapter notes in Writing; on its page, "Make a project for this folder" makes the
// project Thesis, linked ("Folder: Thesis" under its name) and opened. Its list shows "Notes in Thesis". On its board,
// a "Drafting" section, and a chapter note carried from the notes over the board onto "Drafting": it sits there as a
// note card, and the note itself is still in its folder. Archiving the project leaves every note in the folder.
// Frames go to QA_SHOTS.
//
//   cp -cR <seeded sandbox> <copy>
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/project-folder.mjs
import { loadavg } from 'os'
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1280, height: 820 })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && c.both(`${shots}/${name}`)
const until = async (ask) => { for (let i = 0; i < 50; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
const inFolder = async (fid) => (await c.v('folders:items', fid)).filter((one) => one.type === 'capture' && !one.archived).map((one) => one.id).sort().join()
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  // The student's folder: three chapter notes kept in "Thesis".
  const fid = await c.v('folders:make', 'Thesis', null)
  const notes = []
  for (const words of ['Chapter 1: the question', 'Chapter 2: what others found', 'Chapter 3: method']) notes.push(await h.evaluate((text) => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } }), words))
  await c.v('folders:file', notes.map((id) => ({ type: 'capture', id })), fid)
  const kept = await inFolder(fid)

  // From the folder's page: "Make a project for this folder".
  await c.send('folder', `article:${fid}`)
  await wait(1500)
  // In the page's "⋯" since 5 Dec, not a button over the list.
  await h.locator('header [data-list-more] [data-fit-more]:visible').first().click(); await h.getByRole('menuitem', { name: /^Make a project for this folder/ }).click()
  const project = await until(async () => (await c.v('projects')).find((one) => one.folder === fid))
  check('"Make a project for this folder" makes Thesis, linked to it', project?.name === 'Thesis')
  check('and opens it, saying "Folder: Thesis"', await until(async () => (await h.locator(`[data-project-folder="${fid}"]`).textContent().catch(() => '')).includes('Thesis')))
  check('its list shows "Notes in Thesis"', await until(async () => (await h.locator(`[data-folder-notes="${fid}"] [data-folder-note]`).count()) === 3))
  await shot('list-notes')
  // Back on the folder's page, the same line now opens it.
  await c.send('folder', `article:${fid}`)
  await wait(1200)
  check('the folder then offers "Open its project"', await until(async () => { await h.keyboard.press('Escape'); await h.locator('header [data-list-more] [data-fit-more]:visible').first().click(); const on = await h.getByRole('menuitem', { name: /^Open its project/ }).count(); await h.keyboard.press('Escape'); return on > 0 }))
  await c.send('project', project.id)
  await wait(1200)

  // The board, a "Drafting" section, and the first chapter carried onto it.
  await h.locator('[data-project-look="board"]').click()
  await wait(900)
  await h.locator('[data-project-board] [data-add-section]').click()
  const field = h.locator('[data-project-board] input[aria-label="List name"]')
  check('"Add section" on the board names it in place', await until(() => field.isVisible()))
  await field.fill('Drafting')
  await h.keyboard.press('Enter')
  const drafting = await until(async () => (await c.v('projects:sections')).find((one) => one.project === project.id && one.name === 'Drafting'))
  const from = h.locator(`[data-loose-note="${notes[0]}"]`)
  const to = h.locator('[data-project-board] [data-lane]').nth(1)
  const a = await from.boundingBox()
  const b = await to.boundingBox()
  await h.mouse.move(a.x + 20, a.y + a.height / 2)
  await h.mouse.down()
  for (let i = 1; i <= 14; i++) await (h.mouse.move(a.x + 20 + (b.x + 60 - a.x - 20) * (i / 14), a.y + (b.y + 60 - a.y) * (i / 14)), wait(30))
  await wait(250)
  if (shots) await h.screenshot({ path: `${shots}/note-carried.png` })
  await h.mouse.up()
  check('the chapter sits in "Drafting" as a note card', await until(async () => (await to.locator(`[data-note-card="${notes[0]}"]`).count()) === 1))
  check('kept on the board', await until(async () => (await c.v('projects:board-notes', project.id)).some((one) => one.id === notes[0] && one.section === drafting?.id)))
  check('the note itself is still in its folder', (await inFolder(fid)) === kept)
  await shot('board-note')

  // Archived, the project leaves its folder's notes where they are.
  await h.locator('[data-project-head-more]').click()
  await wait(250)
  await h.getByRole('menuitem', { name: 'Archive project' }).click()
  check('archived from its menu', await until(async () => !!(await c.v('projects')).find((one) => one.id === project.id)?.archived))
  check('archiving the project leaves every note in the folder', (await inFolder(fid)) === kept)
  const errors = c.errors.filter((one) => !/ERR_FILE_NOT_FOUND|status of 404/.test(one))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
