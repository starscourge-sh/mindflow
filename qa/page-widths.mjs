// Every page, one width (the owner, 26 Nov: "noticing an inconsistency in page width"). A person walks the sidebar
// from Home to Settings at a wide window and a narrow one; on every page the header's words, the content's boxes and
// the content's words start on the same three edges of the shared column (.page-column, main.css), and the boxes end
// on the box edge from its right, within 1px. Boxes never sit on the word edge (the owner, 26 Nov: one rule):
//   box edge    column left + --list-edge (12px): a box's or a row's border or fill
//   word edge   column left + --list-ink (20px): the first letter or mark of the content
//   head edge   the header line's first letter or mark, on the word edge
// Only the page in front is measured (a page being left is kept in a place of its own, page-swap.tsx), and only what
// is on screen under its header. The Calendar's grid, the Matrix's four boxes and the Map's canvas run the whole width by design: there only
// the header is checked.
//   QA_DATA=<copy of the seed> QA_ARGS=--sandbox QA_ENTRY=out-x/main/index.js HALIGTREE_QA_AWAY=1 [SHOTS=dir] [REPORT=file.json] node qa/page-widths.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
import { judgeColumns, measureColumns as measure } from './page-columns.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`))

// [name, how to get there, the page's id once in front, what is checked: 'all'; 'beside', a column with its contents or
// side cards beside it (its right edge is theirs); 'head', a body the whole width by design; 'own', Settings' three columns]
const PAGES = [
  ['Home', 'home', 'home', 'all'],
  ['Inbox', 'inbox', 'inbox', 'all'],
  ['Writing', 'articles', 'articles', 'all'],
  ['A folder', 'folder', 'folders', 'all'],
  ['Gems', 'nuggets', 'nuggets', 'all'],
  ['Questions', 'questions', 'questions', 'all'],
  ['Tasks Today', 'today', 'today', 'all'],
  ['A project', 'project', 'project', 'all'],
  ['Urgent and important', 'matrix', 'matrix', 'head'],
  ['Calendar', 'calendar', 'calendar', 'head'],
  ['Journal Day', 'day', 'day', 'all'],
  ['Journal Week', 'weekpage', 'weekpage', 'all'],
  ['Journal Month', 'monthpage', 'monthpage', 'all'],
  ['Review', 'review', 'review', 'all'],
  ['Goals', 'goals', 'goals', 'all'],
  ['Feed', 'feed', 'feed', 'beside'],
  ['Files', 'media', 'media', 'all'],
  ['Sources', 'sources', 'sources', 'all'],
  ['Stats', 'stats', 'stats', 'beside'],
  ['Settings', 'settings', 'settings', 'own'],
  ['Map', 'map', 'map', 'head']
]

const c = await sandbox({ width: 1440, height: 900 })
const h = c.h
const report = []
const projects = await c.v('projects')
const hab = projects.find((one) => one.name === 'The Hab')?.id ?? projects[0]?.id
await h.mouse.move(2, 2)
for (const width of [1440, 900]) {
  await c.size(width, 900)
  for (const [name, how, id, what] of PAGES) {
    if (how === 'folder') { await c.go('articles'); await h.locator('aside [data-side-folder]').first().click() }
    else if (how === 'project') { await c.go('today'); await h.locator(`aside [data-project-row="${hab}"]`).first().click() }
    else await c.go(how)
    // In front, read in, and still for a beat (a page that comes in glides 6px).
    let m = null
    for (let tries = 0; tries < 30; tries++) {
      await h.waitForTimeout(150)
      m = await measure(h)
      if (m?.id === id && m.head !== null) break
    }
    await h.waitForTimeout(500)
    await h.mouse.move(2, 2)
    m = await measure(h)
    if (SHOTS) await h.screenshot({ path: `${SHOTS}/${width}-${name.replace(/\W+/g, '-').toLowerCase()}.png` })
    report.push({ width, name, what, ...m })
    console.log(`LOOK ${width} ${name.padEnd(14)} ${JSON.stringify(m)}`)
    if (m?.id !== id) { check(`${width} ${name}: in front`, false, `front is ${m?.id}`); continue }
    if (what === 'own') { console.log(`  (${name}: its own three columns, the sections, the page and its contents, by design; not checked)`); continue }
    if (m.head === null && id === 'home') console.log('  (Home has no header line)')
    if (what === 'head') console.log(`  (${name}: its body runs the whole width by design; only its header is checked)`)
    for (const one of judgeColumns(m, what)) check(`${width} ${name}: ${one.name}`, one.ok, one.detail)
  }
}
if (process.env.REPORT) writeFileSync(process.env.REPORT, JSON.stringify(report, null, 1))
await c.close()
const failed = results.filter((ok) => !ok).length
console.log(`${results.length - failed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
