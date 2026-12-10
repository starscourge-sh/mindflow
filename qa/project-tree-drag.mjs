// A power user tidying a long project tree in the sidebar (side-projects.tsx: the whole tree is one list on the app's
// one drag, sortable.tsx). With 30 projects, some nested, some archived, they carry a sub-project from Reading to just
// under Work (into Work), another out beside a top project (out of Reading), rest a top project on another's middle
// (into it), carry a sub-project onto Tasks' own row (to the top), and try to put Reading, which holds sub-projects,
// beside one of Work's: the card says why before letting go and nothing moves. Each move said once, ⌘Z takes it back.
// Then three projects picked on the Projects tab (⌘-click, ⇧-click) and archived from one right-click, one Undo; and
// ⌘K finds a project by its name.
//
//   qa/run-one.sh <out-dir> project-tree-drag [QA_SHOTS=/some/folder]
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
// Asked again until it holds (a save and its notice land a moment after the drop), for at most 5 s.
const until = async (ask) => { for (let i = 0; i < 50; i++) { const got = await ask(); if (got) return got; await wait(100) } return ask() }
const parentOf = async (id) => (await c.v('projects')).find((one) => one.id === id)?.parent ?? null
const row = (id) => `aside [data-project-row="${id}"]`
// Pressed, moved in small steps to a point down the target row (`at`, 0 its top, 1 its foot), rested, let go. Gives
// back what the card said just before letting go.
const carry = async (fromSel, toSel, { at = 0.85, rest = 150 } = {}) => {
  const from = h.locator(fromSel).first()
  const to = h.locator(toSel).first()
  await from.scrollIntoViewIfNeeded()
  const a = await from.boundingBox()
  const b = await to.boundingBox()
  await h.mouse.move(a.x + 40, a.y + a.height / 2)
  await h.mouse.down()
  const y = b.y + b.height * at
  for (let i = 1; i <= 14; i++) await (h.mouse.move(a.x + 40, a.y + a.height / 2 + (y - a.y - a.height / 2) * (i / 14)), wait(30))
  await wait(rest)
  const card = await h.evaluate(() => document.querySelector('.mf-drag-picture [data-lifted]')?.textContent ?? '')
  if (shots) await h.screenshot({ path: `${shots}/carry-${Date.now()}.png` })
  await h.mouse.up()
  await wait(600)
  return card
}
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  const made = {}
  const mk = async (name, parent = null) => (made[name] = await c.v('projects:make', name, parent))
  for (const name of ['Reading', 'Work', 'Errands', 'Garden']) await mk(name)
  for (const name of ['Novels', 'Papers', 'Poetry']) await mk(name, made.Reading)
  for (const name of ['Quarterly report for the regional planning committee and its many subcommittees', 'Hiring']) await mk(name, made.Work)
  for (let i = 1; i <= 18; i++) await mk(`Side project ${i}`)
  for (const name of ['Old move', 'Tax 2024', 'Wedding']) await (await mk(name), c.v('projects:set', made[name], { archived: true }))
  for (let i = 4; i <= 18; i++) await c.v('projects:set', made[`Side project ${i}`], { starred: false })
  await c.go('alltasks')
  await wait(800)
  check('archived projects stay out of the sidebar', (await h.locator(row(made.Wedding)).count()) === 0)
  check('a long name stops short of the row, its count kept', await h.evaluate((id) => {
    const b = document.querySelector(`aside [data-project-row="${id}"]`)?.getBoundingClientRect()
    const t = document.querySelector(`aside [data-project-row="${id}"] [data-title]`)?.getBoundingClientRect()
    return !!b && !!t && t.right <= b.right
  }, made['Quarterly report for the regional planning committee and its many subcommittees']))

  // A sub-project carried to just under another project: into that one.
  const intoWork = await carry(row(made.Novels), row(made.Work))
  check('carried under another project, the card says “Move into”', /Move into “Work”/.test(intoWork), intoWork)
  check('Novels moves into Work', await until(async () => (await parentOf(made.Novels)) === made.Work))
  check('said once, where it went', /Moved “Novels” into “Work”/.test(await said()), await said())
  check('drawn under Work at once, on its trunk', await until(() => h.evaluate(([n]) => !!document.querySelector(`aside [data-project-twig] [data-project-row="${n}"]`), [made.Novels])))
  await h.keyboard.press('Meta+z')
  check('⌘Z puts it back in Reading', await until(async () => (await parentOf(made.Novels)) === made.Reading))

  // A sub-project carried out, beside a top project: to the row's foot, below the middle that still reads as "going in"
  // (a carry aimed at a row's middle stays going in until 88% down it, since 30 Nov).
  const out = await carry(row(made.Papers), row(made.Errands), { at: 0.95 })
  check('beside a top project, the card says “Move out of”', /Move out of “Reading”/.test(out), out)
  check('Papers is at the top', await until(async () => (await parentOf(made.Papers)) === null))

  // A top project rested on another's middle: into it.
  const nest = await carry(row(made.Garden), row(made.Errands), { at: 0.5, rest: 900 })
  check('rested on a project, the card says “Move into”', /Move into “Errands”/.test(nest), nest)
  check('Garden is in Errands', await until(async () => (await parentOf(made.Garden)) === made.Errands))

  // A project holding sub-projects, beside a sub-project: refused on the card, before letting go.
  const no = await carry(row(made.Reading), row(made.Hiring))
  check('refused on the card, in words', /holds projects of its own/.test(no), no)
  check('and nothing moved', (await parentOf(made.Reading)) === null && (await parentOf(made.Poetry)) === made.Reading)

  // A sub-project onto Tasks' own row: to the top.
  const top = await carry(row(made.Hiring), 'aside [data-row-drop="projects-top"]', { at: 0.5, rest: 250 })
  check('over Tasks, the card says “Move out of”', /Move out of “Work”/.test(top), top)
  check('Hiring is at the top', await until(async () => (await parentOf(made.Hiring)) === null))
  await h.keyboard.press('Meta+z')
  check('⌘Z puts it back in Work', await until(async () => (await parentOf(made.Hiring)) === made.Work))

  // Three picked on the Projects tab and archived from one right-click, with one Undo.
  await c.go('projects')
  await wait(700)
  const pr = (id) => `[data-projects-tree]:not([data-archived]) [data-project-row="${id}"]`
  const three = [6, 7, 8].map((n) => made[`Side project ${n}`])
  await h.locator(pr(three[0])).click({ modifiers: ['Meta'] })
  await h.locator(pr(three[2])).click({ modifiers: ['Shift'] })
  await h.locator(pr(three[1])).click({ button: 'right' })
  await wait(300)
  await h.getByRole('menuitem', { name: 'Archive 3 projects' }).click()
  const archived = async () => (await c.v('projects')).filter((one) => three.includes(one.id) && one.archived).length
  check('three picked projects archived at once', await until(async () => (await archived()) === 3))
  check('said once', /Archived 3 projects/.test(await said()), await said())
  await h.keyboard.press('Meta+z')
  check('⌘Z brings all three back', await until(async () => (await archived()) === 0))

  // ⌘K finds a project by name.
  await h.keyboard.press('Meta+k')
  await wait(500)
  await h.keyboard.type('Hiring')
  await wait(500)
  await h.keyboard.press('Enter')
  check('⌘K opens a project by its name', await until(async () => (await h.locator('[data-project-title]').textContent().catch(() => '')) === 'Hiring'))
  const errors = c.errors.filter((one) => !/ERR_FILE_NOT_FOUND|status of 404/.test(one))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
