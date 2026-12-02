// An everyday user with nested things: in the sidebar they open Writing's History folder and the Renaissance folder in
// it (folders three deep, then the pages they hold), open Tasks' projects (Reading holds Book club), then open The Hab
// and see its task with three subtasks. Every tree in sight must read as one drawing (branches.tsx): one trunk per
// level from under its parent down to its last child's twig, every twig leaving that trunk exactly, and every row on a
// tree hung on a twig of its own. Checked at the 85% and 125% interface sizes, light and dark, after a fold, and after
// a folder is carried to a new place (the lines redrawn where the rows landed).
//
//   qa/run-one.sh <out-dir> tree-lines [QA_SHOTS=/some/folder]
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1180, height: 820 })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && h.screenshot({ path: `${shots}/${name}.png` })

// Every drawn tree on the page, read off its own lines: per level, the trunk and the twigs that leave it, and every
// row hung on that tree with whether a twig meets its middle. Gives back the faults found, in words.
const faults = () => h.evaluate(() => {
  const out = []
  const boxes = [...document.querySelectorAll('[data-branches=""]')].filter((box) => box.querySelector(':scope > svg[data-branch-lines]'))
  let levels = 0
  for (const box of boxes) {
    const svg = box.querySelector(':scope > svg[data-branch-lines]')
    const frame = svg.getBoundingClientRect()
    if (!frame.height) continue
    const twigs = []
    for (const path of svg.querySelectorAll('path[data-branch-level]')) {
      levels++
      const parts = path.getAttribute('d').trim().split(/(?=M)/).map((one) => one.trim())
      const trunk = parts[0].match(/^M ([-\d.]+) ([-\d.]+) V ([-\d.]+)$/)
      if (!trunk) { out.push(`a level's first stroke is not a trunk: ${parts[0]}`); continue }
      const [x, top, bottom] = trunk.slice(1).map(Number)
      if (parts.length < 2) out.push('a trunk with no twig')
      let last = -Infinity
      for (const part of parts.slice(1)) {
        const twig = part.match(/^M ([-\d.]+) ([-\d.]+) A [\d.]+ [\d.]+ 0 0 0 ([-\d.]+) ([-\d.]+) H ([-\d.]+)$/)
        if (!twig) { out.push(`a stroke that is not a twig: ${part}`); continue }
        const [tx, ty, , y, end] = twig.slice(1).map(Number)
        if (Math.abs(tx - x) > 0.5) out.push(`a twig leaves ${Math.abs(tx - x).toFixed(1)}px off its trunk`)
        if (ty < top - 0.5 || ty > bottom + 0.5) out.push(`a twig starts ${ty < top ? top - ty : ty - bottom}px past its trunk's ends`)
        last = Math.max(last, ty)
        twigs.push({ y: frame.top + y, end: frame.left + end })
      }
      if (Math.abs(last - bottom) > 0.5) out.push(`a trunk runs ${(bottom - last).toFixed(1)}px past its last twig`)
    }
    // Every row this tree hangs (rows of the sidebar on it, not those of a deeper tree) meets a twig at its middle.
    for (const row of box.querySelectorAll('[data-side-row]')) {
      let owner = row.parentElement.closest('[data-branches]')
      while (owner && owner.dataset.branches === 'join') owner = owner.parentElement.closest('[data-branches]')
      if (owner !== box || box.contains(row.parentElement.closest('[data-side-row], [data-no-twig], [data-twig-of]'))) continue
      const r = row.getBoundingClientRect()
      if (r.height < 2) continue
      let up = row.parentElement
      let hidden = false
      for (; up && up !== box; up = up.parentElement) if (up.offsetHeight < 1 && getComputedStyle(up).display !== 'contents') hidden = true
      if (hidden) continue
      const mid = r.top + r.height / 2
      const twig = twigs.find((one) => Math.abs(one.y - mid) <= 1.5)
      if (!twig) out.push(`"${row.textContent.trim().slice(0, 24)}" hangs on no twig`)
      else if (r.left - twig.end > 2.5 || twig.end > r.left + 0.5) out.push(`"${row.textContent.trim().slice(0, 24)}"'s twig stops ${(r.left - twig.end).toFixed(1)}px from it`)
    }
  }
  // No tree drawn the old way, in pieces of its own beside these.
  const pieces = document.querySelectorAll('[data-task-row] > svg, [data-project-twig] > span[aria-hidden]').length
  if (pieces) out.push(`${pieces} tree pieces drawn on their own`)
  return { out, levels }
})
const verdict = async (label) => {
  const { out, levels } = await faults()
  check(`${label}: every tree one drawing per level, every row on a twig that meets its trunk (${levels} levels)`, levels > 0 && out.length === 0, out.slice(0, 4).join(' | '))
}
const size = async (percent) => { await h.evaluate((p) => (document.documentElement.style.fontSize = `${(16 * p) / 100}px`), percent); await wait(600) }
const unfold = async (selector) => {
  const fold = h.locator(selector).first()
  if ((await fold.getAttribute('aria-expanded')) === 'true') return
  await fold.locator('xpath=..').hover().catch(() => {})
  await fold.click({ force: true })
  await wait(500)
}

// Writing, opened, then History in it, then Renaissance in that.
await c.go('articles')
await unfold('aside [data-folders-fold="article"]')
const folderId = (name) => h.locator('aside [data-side-folder]', { hasText: name }).first().getAttribute('data-side-folder')
await unfold(`aside [data-folder-fold="${await folderId('History')}"]`)
await unfold(`aside [data-folder-fold="${await folderId('Renaissance')}"]`)
check('Leonardo, three folders deep, is in sight under Writing', await h.locator('aside [data-side-folder]', { hasText: 'Leonardo' }).first().isVisible())
await verdict('Writing open three deep')
await shot('writing-light')

// Tasks' projects, and The Hab's own page, where a task's three subtasks hang under its tick.
const projects = await c.v('projects')
const hab = projects.find((one) => one.name === 'The Hab')?.id
const reading = projects.find((one) => one.name === 'Reading')?.id
const readingFold = h.locator(`aside [data-project-row="${reading}"]`).first()
if (await readingFold.count()) await unfold(`aside [data-folder-fold="${reading}"]`)
await h.locator(`aside [data-project-row="${hab}"]`).first().click()
await wait(1200)
// Its subtasks are light ones (item 286), tucked under the task's count until it is clicked, as steps were.
if (!(await h.locator('[data-task-row][data-twig-of]').count())) { await h.locator('[data-kids-fold]').first().click(); await wait(700) }
const steps = await h.locator('[data-task-row][data-twig-of]').count()
check('The Hab shows its task with its subtasks under it', steps >= 2, `${steps} subtask rows`)
// Each subtask's twig ends at its row and leaves the trunk under its task's tick.
const tasksTree = await h.evaluate(() => {
  const kids = [...document.querySelectorAll('[data-task-row][data-twig-of]')]
  const tick = document.querySelector(`[data-twig-id="${kids[0]?.dataset.twigOf}"] [data-twig-anchor]`)?.getBoundingClientRect()
  const lines = kids[0]?.closest('[data-branches=""]')?.querySelector(':scope > svg[data-branch-lines]')
  const trunk = lines?.querySelector('path')?.getAttribute('d').match(/^M ([-\d.]+)/)
  const x = trunk && lines.getBoundingClientRect().left + Number(trunk[1])
  return { off: tick && x ? Math.abs(tick.left + tick.width / 2 - x) : 99 }
})
check('the subtasks\' trunk runs down from the middle of their task\'s tick', tasksTree.off <= 1, `${tasksTree.off.toFixed(1)}px off`)
await verdict('a project with subtasks, and the sidebar beside it')
await shot('project-light')

// Both looks, both ends of the interface size.
for (const look of ['dark', 'light']) {
  await c.look(look)
  for (const percent of [85, 125]) {
    await size(percent)
    await verdict(`${look}, ${percent}% size`)
    await shot(`project-${look}-${percent}`)
  }
}
await size(100)

// A fold shuts: the trunk ends at the new last row at once, nothing left hanging.
await c.go('articles')
await h.locator(`aside [data-folder-fold="${await folderId('Renaissance')}"]`).first().click({ force: true })
await wait(700)
await verdict('Renaissance folded shut')

// A folder carried to the top of Writing's folders: the lines redrawn where the rows now sit.
const from = h.locator('aside [data-side-folder]', { hasText: 'Trips to write up' }).first()
const to = h.locator('aside [data-side-folder]', { hasText: 'Films and books' }).first()
const a = await from.boundingBox()
const b = await to.boundingBox()
if (a && b) {
  await h.mouse.move(a.x + 40, a.y + a.height / 2)
  await h.mouse.down()
  const y = b.y + b.height * 0.15
  for (let i = 1; i <= 14; i++) await (h.mouse.move(a.x + 40, a.y + a.height / 2 + (y - a.y - a.height / 2) * (i / 14)), wait(30))
  await wait(200)
  await h.mouse.up()
  await wait(1200)
}
const order = await h.evaluate(() => [...document.querySelectorAll('aside [data-side-folder]')].map((one) => one.textContent.trim()).filter(Boolean))
check('Trips to write up was carried above Films and books', order.findIndex((one) => one.includes('Trips')) < order.findIndex((one) => one.includes('Films')), order.slice(0, 4).join(', '))
await verdict('after the carry')
await shot('writing-after-carry')

await c.close()
done()
