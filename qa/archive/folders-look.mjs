// An everyday user opens Writing on the sandbox: its folders first, each the row Writing drew before Folders
// (kept-groups.tsx `GroupTile`): the drawn folder on a page tile's own square, no bigger than the pages' tiles, the
// name, and under it what it holds in words ("3 pages · 1 folder"), never a bare number; then the pages in no folder,
// loose; no line explaining the page under its header and no "Not in a folder" row. Unfolded, a folder's pages hang
// under it as the very rows loose pages are (same height, same tile, a dot and an age under the title), and a folder
// in it unfolds the same way, two deep. What dragging does is said at the list's foot, never between the folders and
// the dated rows (the owner, 26 Nov). Then a folder's own page: its subfolders wear the same picture. Frames, light and
// dark, go to QA_SHOTS.
//
//   cp -cR <seeded sandbox> <copy>
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_SHOTS=<dir> node qa/folders-look.mjs
import { loadavg } from 'os'
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const c = await sandbox({ width: 1200, height: 800 })
const h = c.h
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => shots && c.both(`${shots}/${name}`)
const rows = () => h.evaluate(() => [...document.querySelectorAll('[data-folder-rows] [data-folder-open]')].map((row) => ({
  id: row.getAttribute('data-folder-open'),
  // A folder with no picture of its own is a folder in its colour; one with its own picture wears it, large, as the sidebar does.
  picture: !!row.querySelector('[data-group-tile] > *'),
  name: row.querySelector('[data-folder-row-name]')?.textContent ?? '',
  held: row.querySelector('[data-folder-held]')?.textContent ?? ''
})))
try {
  console.log(`load ${loadavg()[0].toFixed(1)}`)
  // Four folders at the top, at least: the sandbox's own, and one more of the user's making if it has fewer.
  let all = (await c.v('folders')).filter((one) => !one.archived)
  for (let n = all.filter((one) => !one.parent).length; n < 4; n++) await c.v('folders:make', `Shelf ${n + 1}`, null)
  all = (await c.v('folders')).filter((one) => !one.archived)
  await c.go('articles')
  await wait(1500)
  const folders = await rows()
  check('Writing\'s top level draws each top folder as its own picture, or a folder in its colour', folders.length >= 4 && folders.every((one) => one.picture), JSON.stringify(folders))
  const counted = folders.filter((one) => one.held && one.held !== 'Empty')
  check('what each holds is said in words, by kind, then its folders (no tasks: they stay in Tasks)', counted.length > 0 && counted.every((one) => /^\d[\d,]* (pages?|notes?|gems?|folders?)( · \d[\d,]* (pages?|notes?|gems?|folders?))*$/.test(one.held)), JSON.stringify(counted.map((one) => one.held)))
  // An empty folder says so, so the column of counts never has a gap that reads as one gone missing ("Trips to write up", 25 Nov).
  const empty = all.find((one) => !one.parent && !all.some((kid) => kid.parent === one.id) && !folders.find((row) => row.id === one.id)?.held?.match(/\d/))
  if (empty) check(`an empty folder (${empty.name}) says "Empty"`, folders.find((row) => row.id === empty.id)?.held === 'Empty', JSON.stringify(folders.find((row) => row.id === empty.id)))

  // Pointed at, a sidebar folder's buttons (fold, "…", "+") never sit over its name: the name ends before them
  // ("Words worth know…" under all three, 25 Nov).
  const side = all.find((one) => one.name.length >= 16 && !one.parent) ?? all.find((one) => !one.parent)
  const sideRow = h.locator(`[data-side-folder="${side.id}"]`).first()
  await sideRow.scrollIntoViewIfNeeded()
  await sideRow.hover()
  await wait(300)
  const over = await sideRow.evaluate((row) => {
    const name = row.querySelector('[data-title]').getBoundingClientRect()
    const tools = [...row.parentElement.querySelectorAll('[data-folder-fold], [data-folder-more], [data-folder-add]')].map((one) => one.getBoundingClientRect()).filter((box) => box.width)
    return { nameRight: Math.round(name.right), toolsLeft: Math.round(Math.min(...tools.map((box) => box.left))), tools: tools.length }
  })
  check(`pointed at, ${side.name}'s name ends before its ${over.tools} buttons`, over.tools >= 2 && over.nameRight <= over.toolsLeft, JSON.stringify(over))
  await shot('side-hover')
  await h.mouse.move(700, 400)
  const order = await h.evaluate(() => {
    const first = document.querySelector('[data-folder-rows]')
    const loose = document.querySelector('[data-page="articles"] button[data-row]')
    return { folders: !!first, loose: !!loose, foldersFirst: !!first && !!loose && !!(first.compareDocumentPosition(loose) & Node.DOCUMENT_POSITION_FOLLOWING) }
  })
  check('folders first, then the loose pages', order.foldersFirst, JSON.stringify(order))
  const text = await h.evaluate(() => document.querySelector('[data-page="articles"]')?.textContent ?? '')
  check('no line explains the page, and no "Not in a folder" row', !text.includes('Where things live') && !text.includes('A folder holds any kind') && !/Not in a folder/.test(text), text.slice(0, 120))
  await shot('writing-top')

  // Unfolded two deep: a folder holding a page and a folder that holds a page. Its pages are the loose pages' own rows.
  const outer = await c.v('folders:make', 'Old reading notes', null)
  const inner = await c.v('folders:make', 'Essays', outer)
  for (const [title, at] of [['Reading list, the long one', outer], ['On walking', inner]]) {
    const id = await c.v('article:new')
    await c.v('item:save', id, { title })
    await c.v('folders:file', [{ type: 'article', id }], at)
  }
  await wait(800)
  const unfold = async (id) => {
    const row = h.locator(`[data-folder-open="${id}"]`).first()
    await row.scrollIntoViewIfNeeded()
    await row.hover()
    await h.locator(`[data-folder-page-fold="${id}"]`).first().click()
    await wait(600)
  }
  await unfold(outer)
  await unfold(inner)
  const look = await h.evaluate(([outer, inner]) => {
    const box = (el) => el && el.getBoundingClientRect()
    // A loose page: a list row outside every folder's rows.
    const loose = [...document.querySelectorAll('[data-page="articles"] button[data-row]')].find((one) => !one.closest('[data-folder-rows]'))
    const tile = (row) => box(row?.querySelector('[data-row-mark]'))
    // Its own pages, not those of the folder inside it; and the folder inside it, whose page hangs one step further in.
    const kids = [...document.querySelectorAll(`[data-folder-page-in="${outer}"] button[data-row]`)].filter((one) => !one.closest(`[data-folder-page-in="${inner}"]`))
    const deep = [...document.querySelectorAll(`[data-folder-page-in="${inner}"] button[data-row]`)]
    const folder = document.querySelector(`[data-folder-open="${outer}"]`)
    const sub = document.querySelector(`[data-folder-open="${inner}"]`)
    const hint = document.querySelector('[data-hint-line$="-drag"], [data-hint-line="own-order"]')
    const lastRow = [...document.querySelectorAll('[data-page="articles"] button[data-row]')].at(-1)
    return {
      loose: loose && { h: Math.round(box(loose).height), tile: Math.round(tile(loose).width), age: !!loose.querySelector('.tabular-nums') },
      kid: kids[0] && { h: Math.round(box(kids[0]).height), tile: Math.round(tile(kids[0]).width), age: !!kids[0].querySelector('.tabular-nums'), indent: Math.round(tile(kids[0]).left - tile(folder).left) },
      deep: deep[0] && { indent: Math.round(tile(deep[0]).left - tile(sub).left) },
      sub: { indent: Math.round(tile(sub).left - tile(folder).left) },
      folder: { tile: Math.round(tile(folder).width), mark: Math.round(box(folder.querySelector('[data-folder-mark]')).width), held: folder.querySelector('[data-folder-held]')?.textContent },
      twigs: document.querySelectorAll(`[data-folder-page-in="${outer}"] [data-branch-level]`).length,
      hint: hint ? { below: !!lastRow && box(hint).top >= box(lastRow).bottom - 1 } : null
    }
  }, [outer, inner])
  check('a page in an open folder is a loose page\'s own row: as tall, the same tile, an age under its title', !!look.loose && !!look.kid && Math.abs(look.kid.h - look.loose.h) <= 1 && look.kid.tile === look.loose.tile && look.kid.age, JSON.stringify(look))
  check('the folder\'s drawing sits inside a tile as big as a page\'s, smaller than it', look.folder.tile === look.loose?.tile && look.folder.mark < look.folder.tile, JSON.stringify(look.folder))
  check('the open folder says what is inside it: "1 page · 1 folder"', look.folder.held === '1 page · 1 folder', JSON.stringify(look.folder.held))
  check('two deep, each level one step in, on the tree\'s lines', !!look.deep && look.kid.indent > 0 && look.deep.indent === look.kid.indent && look.sub.indent === look.kid.indent && look.twigs >= 2, JSON.stringify({ kid: look.kid, sub: look.sub, deep: look.deep, twigs: look.twigs }))
  check('what dragging does is said at the list\'s foot, if at all, never between folders and rows', !look.hint || look.hint.below, JSON.stringify(look.hint))
  await shot('writing-unfolded-two-deep')

  // A page opened from under the unfolded folder opens beside the list, in place (the owner, 26 Nov: "less jarring if it
  // opens in place"): still Writing's top, the folder still unfolded, the page's own row lit where it hangs.
  const child = await h.evaluate((outer) => [...document.querySelectorAll(`[data-folder-page-in="${outer}"] button[data-row]`)].find((one) => one.closest('[data-folder-page-in]')?.getAttribute('data-folder-page-in') === outer)?.dataset.id ?? null, outer)
  await h.locator(`[data-folder-page-in="${outer}"] button[data-row][data-id="${child}"]`).first().click()
  await wait(1500)
  const inPlace = await h.evaluate(([outer, child]) => ({
    top: !document.querySelector('[data-folder-title]') && !!document.querySelector('[data-folders-title]'),
    unfolded: !!document.querySelector(`[data-folder-page-in="${outer}"]`),
    lit: !!document.querySelector(`[data-folder-page-in="${outer}"] button[data-row][data-id="${child}"][data-open]`),
    editor: !!document.querySelector('[data-head-left]')
  }), [outer, child])
  check('a page opened from under an unfolded folder opens in place: the list keeps its place and path, the row lit', !!child && inPlace.top && inPlace.unfolded && inPlace.lit && inPlace.editor, JSON.stringify(inPlace))
  await shot('child-opened-in-place')

  // A folder with folders in it: its page lists them first, each in the same picture.
  const parent = all.find((one) => all.some((kid) => kid.parent === one.id))
  if (parent) {
    // Back on Writing's own list with nothing open beside it (the page above was opened in place), the folder in sight.
    await c.go('articles'); await wait(1000)
    await h.locator(`[data-folder-open="${parent.id}"]`).first().evaluate((one) => one.scrollIntoView({ block: 'center' }))
    await h.locator(`[data-folder-open="${parent.id}"]`).first().click()
    await wait(1500)
    const subs = await h.evaluate(() => [...document.querySelectorAll('[data-folder-rows] [data-folder-open]')].map((one) => !!one.querySelector('[data-group-tile] [data-folder-mark]')))
    check(`${parent.name}'s page draws its folders as folders`, subs.length > 0 && subs.every(Boolean), JSON.stringify(subs))
    await shot('folder-subfolders')
    // Beside an open page the list is narrow: the path's icon shows whole, every head action stays inside the list,
    // and the fold beside a folder stays inside its column ("Writing › ]", "New f…", a chevron cut to a tick, 25 Nov).
    // Wide enough for the list to stay beside the page (at 1200 the page opened over the whole pane, the list gone, and
    // its hidden path read as an icon 0 px wide). A page of the list's own, never a folder's unfolded row.
    await c.size(1440, 900)
    await wait(500)
    await h.locator('[data-page] [data-sortable-id] button[data-row]').first().click()
    await wait(1500)
    const fit = await h.evaluate(() => {
      const path = document.querySelector('[data-folder-path]')
      const pane = path?.closest('[data-pane]') ?? path?.parentElement
      const edge = pane.getBoundingClientRect()
      const icon = path.querySelector('[data-folder-title] > :first-child')?.getBoundingClientRect()
      const outside = [...path.querySelectorAll('button, label')].filter((one) => { const box = one.getBoundingClientRect(); return box.width && (box.right > edge.right + 0.5 || box.left < edge.left - 0.5) }).map((one) => one.textContent)
      const folds = [...document.querySelectorAll('[data-folder-page-fold]')].map((one) => one.getBoundingClientRect()).filter((box) => box.left < edge.left - 0.5).length
      return { icon: icon && Math.round(icon.width), outside, folds }
    })
    check('narrow: the path\'s folder icon is whole, every action inside the list, every fold inside its column', (fit.icon ?? 99) >= 12 && !fit.outside.length && !fit.folds, JSON.stringify(fit))
    await shot('folder-narrow')
  } else console.log('(no folder holds folders in this book: the subfolders check is skipped)')

  // One folder, one look (the owner, 26 Nov): Old reading notes unfolded on Writing's page, with Essays unfolded in it,
  // then opened from its row. On its own page: Essays first and still unfolded, then its pages, in the order they hung
  // under its row, with no date headings; and the drag line, said once already, is not said again.
  await c.go('articles'); await wait(1200)
  const hung = await h.evaluate((outer) => [...document.querySelectorAll(`[data-folder-page-in="${outer}"] button[data-row]`)].filter((one) => one.closest('[data-folder-page-in]')?.getAttribute('data-folder-page-in') === outer).map((one) => one.dataset.id), outer)
  await h.locator(`[data-folder-open="${outer}"]`).first().click()
  await wait(1500)
  const own = await h.evaluate(([outer, inner]) => ({
    heads: [...document.querySelectorAll('[data-page] [data-group-head]')].map((one) => one.getAttribute('data-group-head')),
    first: document.querySelector('[data-folder-rows] [data-folder-open]')?.getAttribute('data-folder-open'),
    still: !!document.querySelector(`[data-folder-page-in="${inner}"]`),
    pages: [...document.querySelectorAll('[data-page] button[data-row]')].filter((one) => !one.closest('[data-folder-rows]')).map((one) => one.dataset.id),
    drag: [...document.querySelectorAll('[data-hint-line$="-drag"], [data-hint-line="own-order"]')].length
  }), [outer, inner])
  check('opened, a folder reads as it did unfolded: its folder first and still unfolded, its pages in the same order, no date headings', own.first === inner && own.still && !own.heads.length && JSON.stringify(own.pages) === JSON.stringify(hung), JSON.stringify({ ...own, hung }))
  check('the drag line, seen once on Writing, is not said again in a folder', own.drag === 0, String(own.drag))
  await shot('folder-opened-same-look')
} catch (error) {
  check('the run finished', false, String(error?.stack ?? error))
} finally {
  if (c.errors.length) console.log(c.errors.join('\n'))
  await c.close()
  done()
}
