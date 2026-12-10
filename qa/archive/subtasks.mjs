// A task's subtasks are a list ready to write in (17 Nov item 37): an empty row at its end takes the first; ↵ makes it
// and the caret stays on a new row for the next; ↵ in a subtask opens a new row under it; ⇧↵ splits a subtask where the
// caret is; each row is drawn as Today's are, a round tick and the list's size. Driven with keys, as a person types.
// Then a checklist with a date in a step ("test 2 @ 3"): the offer to make it a task, "Make it a task" from its
// right-click (linked back, Undo), a drag by the grip, the last tick's offer to finish; and an empty description with
// no block grip or block menu on its placeholder, and no hint on an empty line once it has words.
// Last, an everyday user works a task's subtasks in Today's list with motion on: adds one from the task's menu (drawn as
// one more subtask), ticks one (it goes and stays gone), folds and opens them (lines go with the rows), presses inside
// the open menu by mistake (nothing carried), and reads the task's Priority choices whole in its details.
// QA_SHOTS=dir keeps the list light and dark.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/subtasks.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 860 })
const { h, v } = c
const shots = process.env.QA_SHOTS
// A task's subtasks (item 286: tasks under it, light or full), in their order.
const steps = async (id) => (await v('tasks')).filter((one) => one.stepOf === id && one.status !== 'dropped')
  .sort((a, b) => (a.sortOrder ?? 1e12) - (b.sortOrder ?? 1e12) || a.createdAt.localeCompare(b.createdAt)).map((one) => one.title)
const top = async (title) => (await v('tasks')).find((one) => one.title === title && one.status === 'open' && !one.stepOf)
const focused = () => h.evaluate(() => { const one = document.activeElement; return one?.hasAttribute('data-subtask-new') ? 'new' : one?.getAttribute('data-subtask') ?? one?.tagName })
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  const made = await v('task:add', 'Morning routine')
  await c.send('task', made.id); await h.waitForTimeout(1400)
  const row = h.locator('[data-subtask-new]').first()
  check('item 37: an empty row is there to type the first in', await row.count() === 1, '')
  await row.click()
  await h.keyboard.type('exercise'); await h.keyboard.press('Enter'); await h.waitForTimeout(300)
  const stay = await focused()
  await h.keyboard.type('shake shower'); await h.keyboard.press('Enter'); await h.waitForTimeout(500)
  check('item 37: ↵ makes it and the caret is on a new row for the next', stay === 'new' && (await focused()) === 'new' && (await steps(made.id)).join('|') === 'exercise|shake shower', `${stay}, ${(await steps(made.id)).join('|')}`)
  // ⇧↵ in "shake shower" after "shake": two subtasks.
  await h.locator('[data-subtask="1"]').click()
  await h.keyboard.press('Meta+ArrowRight')
  for (let i = 0; i < ' shower'.length; i++) await h.keyboard.press('ArrowLeft')
  await h.keyboard.press('Shift+Enter'); await h.waitForTimeout(500)
  check('item 37: ⇧↵ splits a subtask where the caret is', (await steps(made.id)).join('|') === 'exercise|shake|shower' && (await focused()) === '2', `${(await steps(made.id)).join('|')}, caret in ${await focused()}`)
  // ↵ in the first opens a row under it.
  await h.locator('[data-subtask="0"]').click()
  await h.keyboard.press('Enter'); await h.waitForTimeout(300)
  await h.keyboard.type('wash'); await h.keyboard.press('Enter'); await h.waitForTimeout(500)
  check('item 37: ↵ in a subtask opens a new row under it', (await steps(made.id)).join('|') === 'exercise|wash|shake|shower' && (await focused()) === 'new', `${(await steps(made.id)).join('|')}, caret in ${await focused()}`)
  // ⇧↵ in the new row, mid-words: the words before the caret are a subtask, the rest wait in the row for the next.
  await h.keyboard.type('dry fold')
  for (let i = 0; i < ' fold'.length; i++) await h.keyboard.press('ArrowLeft')
  await h.keyboard.press('Shift+Enter'); await h.waitForTimeout(500)
  const left = await h.evaluate(() => document.querySelector('[data-subtask-new]')?.value ?? '')
  check('item 37: ⇧↵ in the new row makes what is before the caret a subtask, the rest stays to write on', (await steps(made.id)).join('|') === 'exercise|wash|dry|shake|shower' && left === 'fold' && (await focused()) === 'new', `${(await steps(made.id)).join('|')}, left "${left}", caret in ${await focused()}`)
  await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  const look =await h.evaluate(() => {
    const tick = document.querySelector('[data-subtasks] [role="checkbox"]')
    const rows = [...document.querySelectorAll('[data-subtasks] [role="listitem"]')].map((one) => Math.round(one.getBoundingClientRect().height))
    return { round: tick ? getComputedStyle(tick).borderRadius : '', size: tick ? Math.round(tick.getBoundingClientRect().width) : 0, rows }
  })
  check('item 37: rows drawn as Today\'s, a round tick and a row each', parseFloat(look.round) >= 8 && look.size >= 17 && look.rows.every((one) => one >= 34), JSON.stringify(look))
  if (shots) await c.both(`${shots}/subtasks`)

  // An everyday user's checklist: a step whose words say when is offered as a task of its own; one made a task is
  // linked back and leaves the list, Undo puts it back; the rows drag into a new order; the last tick offers to finish.
  const trip = await v('task:add', 'Plan the trip')
  await c.send('task', trip.id); await h.waitForTimeout(1400)
  await h.locator('[data-subtask-new]').first().click()
  await h.keyboard.type('test 1'); await h.keyboard.press('Enter'); await h.waitForTimeout(300)
  await h.keyboard.type('test 2 @ 3'); await h.waitForTimeout(300)
  const lit = await h.evaluate(() => {
    const field = document.querySelector('[data-subtask-new]')
    const row = field?.closest('[role="listitem"]')
    return { marks: [...(field?.parentElement?.querySelectorAll('mark') ?? [])].map((one) => one.textContent), offer: row?.querySelector('[data-subtask-offer]')?.textContent ?? '' }
  })
  check('a date typed in a subtask lights, and "Make it a task, due …" is offered beside it', lit.marks.some((one) => /3/.test(one ?? '')) && /^Make it a task, due /.test(lit.offer), JSON.stringify(lit))
  await h.keyboard.press('Enter'); await h.waitForTimeout(500)
  check('the offer never converts by itself: ↵ keeps both as subtasks', (await steps(trip.id)).join('|') === 'test 1|test 2 @ 3' && !(await top('test 1')), (await steps(trip.id)).join('|'))
  await h.locator('[data-subtask="0"]').click({ button: 'right' }); await h.waitForTimeout(300)
  const lines = await h.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((one) => one.textContent?.trim()))
  await h.getByRole('menuitem', { name: /^Make it a task/ }).click(); await h.waitForTimeout(900)
  const graduated = await top('test 1')
  check('right-click "Make it a task": "test 1" out from under it, a task of its own, one subtask left',
    !!graduated && (await steps(trip.id)).join('|') === 'test 2 @ 3' && lines.some((one) => /^Move down/.test(one ?? '')) && lines.some((one) => /^Delete/.test(one ?? '')),
    `${!!graduated}, ${(await steps(trip.id)).join('|')}, menu ${lines.join(' / ')}`)
  await h.getByRole('button', { name: /^Undo/ }).first().click(); await h.waitForTimeout(900)
  check('Undo takes the task back and puts "test 1" back where it was', !(await top('test 1')) && (await steps(trip.id)).join('|') === 'test 1|test 2 @ 3', (await steps(trip.id)).join('|'))
  // Dragged by its grip, the shared carry: one drop line while carried, the new order kept on letting go.
  const rowsAt = await h.evaluate(() => [...document.querySelectorAll('[data-subtasks] [data-sortable-id]')].map((one) => { const box = one.getBoundingClientRect(); return { x: box.left, y: box.top + box.height / 2, h: box.height } }))
  await h.mouse.move(rowsAt[1].x + 40, rowsAt[1].y); await h.waitForTimeout(150)
  await h.mouse.move(rowsAt[1].x - 7, rowsAt[1].y); await h.mouse.down()
  await h.mouse.move(rowsAt[1].x - 7, rowsAt[1].y - 8, { steps: 3 }); await h.waitForTimeout(150)
  await h.mouse.move(rowsAt[0].x - 7, rowsAt[0].y - rowsAt[0].h / 3, { steps: 10 }); await h.waitForTimeout(250)
  const carried = await h.evaluate(() => ({ lines: document.querySelectorAll('[data-drop-line]').length, cards: document.querySelectorAll('[data-lifted], [data-carried-self]').length }))
  await h.mouse.up(); await h.waitForTimeout(600)
  // A list that only reorders carries the row itself (sortable.tsx `itself`), a list that also takes rows in carries a card: one of the two.
  check('drag a subtask by its grip: the one drop line and card (or the row itself), and the new order kept', carried.lines === 1 && carried.cards === 1 && (await steps(trip.id)).join('|') === 'test 2 @ 3|test 1', `${JSON.stringify(carried)}, ${(await steps(trip.id)).join('|')}`)
  await h.locator('[data-subtasks] [role="checkbox"]').nth(0).click(); await h.waitForTimeout(300)
  const early = await h.getByRole('button', { name: /Finish it/ }).count()
  await h.locator('[data-subtasks] [role="checkbox"]').nth(1).click(); await h.waitForTimeout(500)
  const offered = await h.getByText('All done: finish the task too?').count()
  const still = (await v('tasks')).find((one) => one.id === trip.id)?.status
  await h.getByRole('button', { name: /Finish it/ }).first().click(); await h.waitForTimeout(800)
  check('ticking the last open subtask offers to finish the task, and only then; it finishes when asked',
    early === 0 && offered >= 1 && still === 'open' && (await v('tasks')).find((one) => one.id === trip.id)?.status === 'done', `early ${early}, offered ${offered}, before ${still}, after ${(await v('tasks')).find((one) => one.id === trip.id)?.status}`)

  // A task with no description: its one empty line shows no block grip, and a right-click there opens no block menu.
  const bare = await v('task:add', 'Pack bags')
  await c.send('task', bare.id); await h.waitForTimeout(1400)
  const line = h.locator('p.is-editor-empty[data-placeholder^="Add a description"]').first()
  const gripShown = () => h.evaluate(() => {
    const grip = [...document.querySelectorAll('.tiptap-drag-handle')].find((one) => one.getClientRects().length)
    // What a person sees: a grip in sight, not see-through (it fades, so read once the fade is over).
    const look = grip && getComputedStyle(grip)
    return !!look && look.visibility !== 'hidden' && Number(look.opacity) > 0.5 && look.pointerEvents !== 'none'
  })
  const box = await line.boundingBox()
  await h.mouse.move(box.x + 30, box.y + box.height / 2); await h.waitForTimeout(150)
  await h.mouse.move(box.x + 60, box.y + box.height / 2, { steps: 4 }); await h.waitForTimeout(400)
  const gripOnBare = await gripShown()
  await h.mouse.click(box.x + 60, box.y + box.height / 2, { button: 'right' }); await h.waitForTimeout(400)
  const blockMenu = await h.evaluate(() => [...document.querySelectorAll('[role="menu"]')].some((one) => /Turn into|Duplicate/.test(one.textContent ?? '')))
  await h.keyboard.press('Escape'); await h.waitForTimeout(200)
  await h.mouse.click(box.x + 60, box.y + box.height / 2); await h.keyboard.type('Passport'); await h.waitForTimeout(300)
  await h.mouse.move(box.x + 30, box.y + box.height / 2, { steps: 4 }); await h.waitForTimeout(400)
  const gripOnWords = await gripShown()
  check('an empty description shows no block grip and opens no block menu; once written in, the grip is back', !gripOnBare && !blockMenu && gripOnWords, `grip on the empty line ${gripOnBare}, block menu ${blockMenu}, grip once written ${gripOnWords}`)
  // A new empty line under the written one (item 73, 8 Dec: between link cards it showed "Add a description: …", whose
  // second line ran over the card under it): the hint is for an empty description only, never one empty line in it.
  // The caret is still at the end of "Passport" (the empty-line locator above no longer matches once it has words).
  await h.keyboard.press('End'); await h.keyboard.press('Enter'); await h.waitForTimeout(300)
  const hintOnLine = await h.evaluate(() => [...document.querySelectorAll('.ProseMirror p.is-empty')].map((one) => getComputedStyle(one, '::before').content).filter((one) => one && one !== 'none' && one !== '""'))
  check('an empty line under written words shows no description hint', hintOnLine.length === 0, JSON.stringify(hintOnLine))
  await h.keyboard.press('Backspace')

  // (Today's steps carried alone, 6 Nov: steps are subtask rows now, carried as rows; qa/zz-subtasks.mjs walks them.)

  // On a project's page, as on Today: a task carried one indent right under another becomes its subtask (the owner, 24 Nov: "im failing
  // to drag onto and make as subtask"; it made a group there). The row lights as the parent and the card says so.
  const pid = await v('projects:make', 'Kitchen redo', null)
  const [paint, tape] = [await v('task:add', 'Paint the cupboards'), await v('task:add', 'Buy masking tape')]
  await v('projects:file', [paint.id, tape.id], pid)
  await c.send('project', pid); await h.waitForTimeout(1500)
  const rowBox = (id) => h.evaluate((one) => { const r = document.querySelector(`[data-task-row][data-id="${one}"] [data-title]`)?.getBoundingClientRect(); const row = document.querySelector(`[data-task-row][data-id="${one}"]`)?.getBoundingClientRect(); return r && row && { x: r.left + 20, y: r.top + r.height / 2, mid: row.top + row.height / 2 } }, id)
  const [pa, ta] = [await rowBox(paint.id), await rowBox(tape.id)]
  await h.mouse.move(ta.x, ta.y); await h.mouse.down()
  await h.mouse.move(ta.x, ta.y - 8, { steps: 3 }); await h.waitForTimeout(120)
  // Carried one indent right where it stands, under "Paint the cupboards" (item 290: an ordered list nests by the indent,
  // its line stepped in, never by a row's middle).
  await h.mouse.move(ta.x + 40, ta.y, { steps: 10 }); await h.waitForTimeout(400)
  await h.mouse.move(ta.x + 42, ta.y, { steps: 1 }); await h.waitForTimeout(300)
  const aimed = await h.evaluate(() => ({ card: document.querySelector('[data-lifted]')?.textContent ?? '' }))
  if (shots) await c.both(`${shots}/project-nest`)
  await h.mouse.up(); await h.waitForTimeout(900)
  const nested = (await v('tasks')).find((one) => one.id === tape.id)
  check('on a project\'s page a task held on another becomes its subtask, never a group', /Make it a subtask of/.test(aimed.card) && nested?.stepOf === paint.id && !nested?.taskGroup,
    `${JSON.stringify(aimed)}, stepOf ${nested?.stepOf}, group ${nested?.taskGroup}`)

  // An everyday user on Tasks › Today, with motion on, working a task's subtasks in the list (the owner, 7 to 9 Dec:
  // work list 42, 46, 49, 86, 89, 90, 91). Ticked tasks set to go, as they are unless changed.
  {
  await v('settings:set', { motion: true })
  const trip = await v('task:add', 'Plan the trip', null, true)
  for (const words of ['Book trains ~2h', 'Pack the bags', 'Call Sam']) await v('task:light', trip.id, words)
  await c.go('today'); await h.waitForTimeout(1200)
  const tripRow = `[data-task-row][data-id="${trip.id}"]`
  await h.locator(`[data-kids-fold="${trip.id}"]`).click(); await h.waitForTimeout(700)
  const chip = h.locator('[data-task-row]', { hasText: 'Book trains' }).locator('[data-length-chip]')
  check('item 90: a subtask written "~2h" wears the length pill a task does', (await chip.count()) === 1 && /2\s?h/.test(await chip.innerText()), await chip.count() ? await chip.innerText() : 'no pill')

  // 89: "Add a subtask" from the task's menu: the line is one more subtask, under the last, on the tree, their size.
  await h.locator(`${tripRow} [data-title]`).click({ button: 'right' }); await h.waitForTimeout(300)
  await h.getByRole('menuitem', { name: /Add a subtask/ }).click(); await h.waitForTimeout(700)
  const writer = await h.evaluate((id) => {
    const line = document.querySelector('[data-write-line][data-step]')
    const kids = [...document.querySelectorAll(`[data-task-row][data-subtask-of="${id}"]`)]
    if (!line || !kids.length) return null
    const last = kids[kids.length - 1]
    const at = line.getBoundingClientRect()
    const mid = at.top + at.height / 2
    const twig = [...document.querySelectorAll('[data-branch-level]')].some((path) => Math.abs(path.getBoundingClientRect().bottom - mid) < 6)
    return {
      under: !!(last.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING), inTask: !!line.closest(`[data-task-row][data-id="${id}"]`), twig,
      left: Math.round(at.left - last.getBoundingClientRect().left),
      circle: Math.round(line.querySelector('span[aria-hidden]').getBoundingClientRect().width - last.querySelector('[data-task-tick]').getBoundingClientRect().width),
      caret: line.contains(document.activeElement)
    }
  }, trip.id)
  check('item 89: a subtask being added stands under the last subtask, on their tree line, at their indent and circle size, caret in it',
    !!writer && writer.under && !writer.inTask && writer.twig && Math.abs(writer.left) <= 1 && writer.circle === 0 && writer.caret, JSON.stringify(writer))
  if (shots) await c.both(`${shots}/subtask-adding`)
  await h.keyboard.type('Buy adapters'); await h.keyboard.press('Enter'); await h.waitForTimeout(700)
  await h.keyboard.press('Escape'); await h.waitForTimeout(700)
  const adapters = (await v('tasks')).find((one) => one.title === 'Buy adapters')
  check('item 89: ↵ makes it a subtask of that task; Esc folds the line away', adapters?.stepOf === trip.id && (await h.locator('[data-write-line]').count()) === 0, `stepOf ${adapters?.stepOf}, lines ${await h.locator('[data-write-line]').count()}`)

  // 46: a subtask ticked in the list goes as a ticked task goes, and never comes back (sampled every 50 ms, 3 s).
  await h.evaluate(() => {
    clearInterval(window.__tickWatch)
    window.__seen = []
    let n = 0
    window.__tickWatch = setInterval(() => {
      const row = [...document.querySelectorAll('[data-task-row]')].find((one) => one.textContent.includes('Pack the bags'))
      window.__seen.push(row && row.getBoundingClientRect().height > 4 && Number(getComputedStyle(row).opacity) > 0.1 ? 1 : 0)
      if (++n >= 60) clearInterval(window.__tickWatch)
    }, 50)
  })
  await h.locator('[data-task-row]', { hasText: 'Pack the bags' }).locator('[data-task-tick]').click()
  await h.waitForTimeout(3300)
  const seen = (await h.evaluate(() => window.__seen)).join('')
  check('item 46: a ticked subtask leaves and stays gone', seen.includes('0') && !seen.slice(seen.indexOf('0')).includes('1'), seen)

  // 86: its subtasks folded shut, then open again, sampled every 50 ms: the tree lines never reach below what is still
  // seen of the rows, and no row's words run out of its place (squashed, or drawn over the part below).
  const foldWatch = (id) => h.evaluate((id) => {
    clearInterval(window.__foldWatch)
    window.__fold = []
    let n = 0
    window.__foldWatch = setInterval(() => {
      const parent = document.querySelector(`[data-task-row][data-id="${id}"]`).getBoundingClientRect()
      const places = [...document.querySelectorAll(`[data-task-row][data-subtask-of="${id}"]`)].map((row) => row.closest('[data-index]') ?? row)
      const seenFoot = Math.max(parent.bottom, ...places.map((one) => { const r = one.getBoundingClientRect(); return r.height > 1 ? r.bottom : 0 }))
      const lines = [...document.querySelectorAll('[data-branch-level]')].map((path) => path.getBoundingClientRect()).filter((r) => r.top >= parent.top - 2 && r.top <= parent.bottom + 4)
      const spill = places.some((one) => one.getBoundingClientRect().height > 1 && one.scrollHeight > one.clientHeight + 1 && !/clip|hidden/.test(getComputedStyle(one).overflowY))
      window.__fold.push({ over: Math.round(Math.max(0, ...lines.map((r) => r.bottom)) - seenFoot), spill })
      if (++n >= 16) clearInterval(window.__foldWatch)
    }, 50)
  }, id)
  const fold = h.locator(`[data-kids-fold="${trip.id}"]`)
  await foldWatch(trip.id); await fold.click(); await h.waitForTimeout(1000)
  const shutting = await h.evaluate(() => window.__fold)
  await foldWatch(trip.id); await fold.click(); await h.waitForTimeout(1000)
  const opening = await h.evaluate(() => window.__fold)
  const bad = (frames) => frames.filter((one) => one.over > 3 || one.spill)
  check('item 86: folding and opening, the tree lines go with the rows and no row spills out of its place',
    bad(shutting).length === 0 && bad(opening).length === 0, JSON.stringify({ shutting, opening }))

  // 91: the task's right-click menu open, a press inside it moved down: nothing under it is carried. Then a press on a
  // row while the menu is open only closes it.
  await h.locator(`${tripRow} [data-title]`).click({ button: 'right' }); await h.waitForTimeout(400)
  // Pressed and let go on an island's label: a part of the menu that is neither a line nor the gap between lines, so
  // the click it makes picks nothing (context-menu.tsx MenuScroll). Let go on the padding, the lit line ran; with Esc
  // first, the let-go landed on whatever lay under the closed menu and opened it.
  const label = await h.locator('[role="menu"] [data-slot="context-menu-label"]').first().boundingBox()
  const [lx, ly] = [label.x + 6, label.y + label.height / 2]
  await h.mouse.move(lx, ly); await h.mouse.down()
  await h.mouse.move(lx, ly + 60, { steps: 8 }); await h.waitForTimeout(250)
  const carriedInMenu = await h.evaluate(() => !!document.querySelector('[data-lifted]'))
  await h.mouse.move(lx, ly, { steps: 4 }); await h.mouse.up(); await h.waitForTimeout(300)
  // Still the list, its menu still open, for the press outside it.
  const reopened = (await h.locator(tripRow).count()) === 1 ? await h.locator('[role="menu"]').count() : 0
  const other = await h.locator('[data-task-row]', { hasText: 'Book trains' }).locator('[data-title]').boundingBox()
  await h.mouse.move(other.x + 20, other.y + other.height / 2); await h.mouse.down()
  await h.mouse.move(other.x + 20, other.y + other.height / 2 + 50, { steps: 8 }); await h.waitForTimeout(250)
  const carriedOutside = await h.evaluate(() => !!document.querySelector('[data-lifted]'))
  await h.mouse.up(); await h.waitForTimeout(400)
  const menuLeft = await h.locator('[role="menu"]').count()
  // Only closed it: the list still there and nothing opened by the press.
  const opened = await h.locator('[data-task-row][data-open]').count()
  const listLeft = await h.locator(tripRow).count()
  check('item 91: a press inside an open menu carries nothing; one outside it only closes it', !carriedInMenu && reopened > 0 && !carriedOutside && menuLeft === 0 && opened === 0 && listLeft === 1,
    `in the menu ${carriedInMenu}, menu open for the press outside ${reopened}, outside ${carriedOutside}, menus left ${menuLeft}, opened ${opened}, list there ${listLeft}`)
  if ((await h.locator('[role="menu"]').count()) > 0) await h.keyboard.press('Escape')

  // 42, 49: the task's Priority choices, in its details beside it and in a narrow window: every word whole, each choice
  // inside the island with room on every side, the picked one ("None") too.
  const priorityFits = () => h.evaluate(() => {
    const grid = document.querySelector('[data-priority-choices]')
    const island = grid?.closest('.mf-island')
    if (!grid || !island) return null
    const box = island.getBoundingClientRect()
    const cells = [...grid.querySelectorAll('button')]
    const inset = Math.min(...cells.map((one) => { const r = one.getBoundingClientRect(); return Math.min(r.left - box.left, box.right - r.right, r.top - box.top, box.bottom - r.bottom) }))
    const cut = cells.filter((one) => { const word = one.querySelector('span:last-child').getBoundingClientRect(); const r = one.getBoundingClientRect(); return word.left < r.left || word.right > r.right })
    return { inset: Math.round(inset), cut: cut.map((one) => one.getAttribute('aria-label')), width: Math.round(box.width) }
  })
  await c.send('task', trip.id); await h.waitForTimeout(1400)
  const wide = await priorityFits()
  if (shots) await c.both(`${shots}/priority-panel`)
  await c.size(720, 860); await h.waitForTimeout(600)
  const narrow = await priorityFits()
  if (shots) await c.both(`${shots}/priority-narrow`)
  await c.size(1300, 860)
  const fits = (one) => !!one && one.inset >= 3 && one.cut.length === 0
  check('items 42 and 49: every Priority choice whole and inside its island with room round it', fits(wide) && fits(narrow), JSON.stringify({ wide, narrow }))

  // 90: a subtask renamed in the task's own Subtasks with a length reads it as its length, and wears the pill there.
  const at = (await steps(trip.id)).indexOf('Call Sam')
  await h.locator(`[data-subtask="${at}"]`).click(); await h.keyboard.press('Meta+ArrowRight')
  await h.keyboard.type(' ~15min'); await h.keyboard.press('Enter'); await h.waitForTimeout(600); await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  const sam = (await v('tasks')).find((one) => one.stepOf === trip.id && one.title.startsWith('Call Sam'))
  const samPill = await h.locator(`[data-subtask-row="${at}"] [data-length-chip]`).count()
  check('item 90: "~15min" typed into a subtask in its task\'s Subtasks is its length, shown as its pill', sam?.title === 'Call Sam' && sam?.estimate === 15 && samPill === 1, `${sam?.title}, ${sam?.estimate}, pill ${samPill}`)
  }
} finally {
  await c.close()
}
done()
