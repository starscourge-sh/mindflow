// Quick capture's Tasks tab beside the Tasks page, count by count (the owner, 3 Dec: "why do i see more tasks only from
// the quick capture?": the box said "Tasks 134 · No date 104" while Tasks' All said "45 to go"). Both now list by one rule
// (lib/tasks.ts onTab, standsIn, nestSubtasks). An everyday user's book, on top of the sandbox's own tasks:
//   - "Plan the reading group", no date, with two light subtasks (its steps) and a full one (a priority of its own);
//   - "Return the library books" in a project; "Learn the banjo" held in Maybe;
//   - "Old essay", done, with an open step left under it (what the one-time move of 2 Dec made 65 of).
// 1. Tasks' All, Today and Upcoming say how many are to go, and All's "No date" heading its own count. The sidebar's
//    Tasks count and the box's tab count equal Today's "to go", its Today and Upcoming chips Today's and Upcoming's, its
//    No date chip All's "No date" (a full subtask folded under its task counted, as it is anywhere).
// 2. In the box, the light subtasks are not rows of their own: the task's count is their fold; opened, they stand under
//    it on the tree line (data-twig-of). The held task and the done task's leftover step show nowhere.
// 3. A first-timer writes a short list with the project on a line of its own (">errands"): two tasks are made, both
//    filed in Errands, and no task is named ">errands".
// Real pointer and keys in the box. QA_SHOTS keeps the box's Tasks tab and Tasks' All, light and dark.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/box-task-parity.mjs
import { mkdirSync } from 'fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
// The Mac's model stood in, saying "task", as box-reads.mjs has it: the list in part 3 is read as tasks.
process.env.HALIGTREE_QA_CAPS = 'ai'
process.env.HALIGTREE_QA_KIND = 'task'

const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 820 })
const { page, h, v, go, both, close } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
/** "45 to go" on the Tasks page's line, as a number (-1 when not shown). */
const toGo = () => h.evaluate(() => Number((document.querySelector('[role="main"]')?.textContent?.match(/([\d,]+)\s*to go/)?.[1] ?? '-1').replace(/,/g, '')))
/** A part's heading count on the Tasks page ("No date 15"), 0 when the part is not there. */
const heading = (name) => h.evaluate((n) => Number(document.querySelector(`[data-row-part="${n}"]`)?.textContent?.match(/([\d,]+)\s*$/)?.[1]?.replace(/,/g, '') ?? '0'), name)
/** A chip's number in the box's Tasks tab ("Today 3"), 0 when it shows none. */
const chip = (name) => page.evaluate((n) => {
  const one = [...document.querySelectorAll('[data-box-tab="today"] button[aria-pressed]')].find((b) => (b.getAttribute('aria-label') ?? '').startsWith(n))
  return Number(one?.getAttribute('aria-label')?.slice(n.length).trim().replace(/,/g, '') || '0')
}, name)
const tabCount = () => page.evaluate(() => Number(document.querySelector('[data-box-tab-id="today"]')?.textContent?.match(/([\d,]+)\s*$/)?.[1]?.replace(/,/g, '') ?? '0'))
/** The rows the box's Tasks tab draws: words, and whose subtask it stands under. */
const boxRows = () => page.evaluate(() => [...document.querySelectorAll('[data-box-tab="today"] [data-task-title]')].map((t) => ({ title: t.textContent?.trim() ?? '', of: t.closest('[data-twig-of]')?.getAttribute('data-twig-of') ?? null })))
const pickChip = async (name) => {
  await page.locator('[data-box-tab="today"] button[aria-pressed]', { hasText: name }).first().click()
  await page.waitForTimeout(500)
}

try {
  await v('settings:set', { sounds: false, hintRate: 0, boxOneLine: false, boxGlance: false })
  // The everyday user's tasks, made through the app's own doors.
  const parent = await v('task:add', 'Plan the reading group')
  await v('task:save', parent.id, { subtasks: [{ text: 'Pick the book', done: false }, { text: 'Book the room', done: false }] })
  const full = await v('task:add', 'Email the reading group')
  await v('task:save', full.id, { stepOf: parent.id, priority: 2 })
  const project = await v('projects:make', 'Errands')
  const filed = await v('task:add', 'Return the library books')
  await v('projects:file', [filed.id], project)
  const held = await v('task:add', 'Learn the banjo')
  await v('task:hold', held.id, new Date().toISOString())
  const old = await v('task:add', 'Old essay')
  const leftover = await v('task:add', 'Old essay footnotes')
  await v('task:save', leftover.id, { stepOf: old.id })
  await v('task:save', old.id, { status: 'done' })
  // Item 113 (the Grok hunt, 9 Dec: Today said "16 to go" beside the sidebar's 15): a task due today but waiting on
  // someone, and a step due today under a task already done. Neither is to go today, anywhere.
  const waits = await v('task:add', 'Hear back from the landlord')
  await v('task:save', waits.id, { waitingOn: 'the landlord', due: new Date().toISOString() })
  const step = await v('task:add', 'Old essay bibliography')
  await v('task:save', step.id, { stepOf: old.id, due: new Date().toISOString() })
  await wait(600)

  // 1. The Tasks page's own numbers.
  await go('alltasks'); await wait(1200)
  const all = await toGo()
  // All is a long list drawn as it scrolls: walk it down (at most 30 steps) until the "No date" heading is drawn.
  for (let i = 0; i < 30 && !(await h.evaluate(() => !!document.querySelector('[data-row-part="No date"]'))); i++) {
    await h.evaluate(() => { const s = [...document.querySelectorAll('[role="main"] *')].find((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)); s?.scrollBy(0, 600) })
    await wait(150)
  }
  const allNoDate = await heading('No date')
  if (shots) await both(join(shots, 'tasks-all'))
  await go('today'); await wait(1200)
  const today = await toGo()
  await go('upcoming'); await wait(1200)
  const upcoming = await toGo()
  check('Tasks says how many are to go on All, Today and Upcoming', all > 0 && today >= 0 && upcoming >= 0, JSON.stringify({ all, today, upcoming, allNoDate }))
  const side = await h.evaluate(() => Number(document.querySelector('[data-side-count="today"]')?.textContent?.replace(/[^\d]/g, '') || '0'))
  check('the sidebar’s Tasks count says what Today’s “to go” says', side === today, `sidebar ${side}, Today ${today}`)

  // The box, its Tasks tab, by a click on the tab.
  // The side panel starts closed for a new person; open it as a returning one has it (as box-panel-start does).
  await page.evaluate(() => localStorage.setItem('boxPanel', 'open'))
  await page.reload(); await page.waitForTimeout(1500)
  await h.evaluate(() => window.api.showPrompt())
  await page.waitForSelector('[data-box-tab-id="today"]', { state: 'visible' })
  await page.click('[data-box-tab-id="today"]')
  await page.waitForTimeout(900)
  check('the box’s Tasks tab counts what Tasks’ Today counts', (await tabCount()) === today, `box ${await tabCount()}, Today ${today}`)
  check('its Today chip counts what Today counts', (await chip('Today')) === today, `box ${await chip('Today')}, Today ${today}`)
  check('its Upcoming chip counts what Upcoming counts', (await chip('Upcoming')) === upcoming, `box ${await chip('Upcoming')}, Upcoming ${upcoming}`)
  check('its No date chip counts what All’s “No date” counts', (await chip('No date')) === allNoDate, `box ${await chip('No date')}, All’s No date ${allNoDate}`)

  // 2. Subtasks under their task, never loose; held and leftover nowhere.
  await pickChip('No date')
  let rows = await boxRows()
  check('no subtask is a loose row of its own', rows.filter((one) => ['Pick the book', 'Book the room', 'Email the reading group'].includes(one.title)).every((one) => one.of === parent.id), JSON.stringify(rows.slice(0, 12)))
  check('the held task is not listed', !rows.some((one) => one.title === 'Learn the banjo'))
  check('a done task’s leftover step is not listed', !rows.some((one) => one.title === 'Old essay footnotes'))
  // Put off to Maybe, it is in the box's own "Maybe" list, under "More", as Tasks keeps it in its Maybe (the owner, 6 Dec:
  // Maybe is a hold, and the box's Maybe read a later list and was always empty).
  await page.click('[data-box-tab="today"] [data-later-lists]'); await page.waitForTimeout(400)
  await page.getByRole('menuitem', { name: /^Maybe/ }).click(); await page.waitForTimeout(600)
  rows = await boxRows()
  check('the box’s “Maybe” lists the task put off to Maybe, and only there', rows.some((one) => one.title === 'Learn the banjo'), JSON.stringify(rows.map((one) => one.title)))
  await pickChip('No date')
  // A power user on keys (the owner, 7 Dec: "confusing that its still on the task when i reopen but it says im on
  // 'inbox'"): a task opened, the panel moved to Inbox, then ⌘[ back to the note and ⌘] forward to the task: the panel
  // lights Tasks again, never Inbox beside an open task.
  await page.locator('[data-box-tab="today"] [data-task-title]', { hasText: 'Return the library books' }).first().click(); await page.waitForTimeout(800)
  await page.click('[data-box-tab-id="inbox"]'); await page.waitForTimeout(400)
  await page.keyboard.press('Meta+BracketLeft'); await page.waitForTimeout(600)
  await page.keyboard.press('Meta+BracketRight'); await page.waitForTimeout(800)
  const lit = await page.evaluate(() => ({ tab: document.querySelector('[data-box-tab-id][aria-selected="true"]')?.getAttribute('data-box-tab-id'), open: !!document.querySelector('[data-box-reading], [aria-label="Reading"]') }))
  check('a task come back to by ⌘] lights Tasks in the panel, not Inbox', lit.tab === 'today', JSON.stringify(lit))
  // Back to the note, for writing in the box again.
  await page.keyboard.press('Meta+BracketLeft'); await page.waitForTimeout(600)
  await page.click('[data-box-tab-id="today"]'); await page.waitForTimeout(400)
  await pickChip('No date')
  const fold = page.locator(`[data-box-tab="today"] [data-kids-fold="${parent.id}"]`)
  check('the task shows its subtasks’ count as a fold', (await fold.count()) === 1, await fold.textContent().catch(() => ''))
  if (await fold.count()) {
    // Its full subtask hangs open already, as on Tasks: the fold shuts it, then opens all three again.
    if ((await fold.getAttribute('aria-expanded')) === 'true') { await fold.click(); await page.waitForTimeout(400) }
    await fold.click(); await page.waitForTimeout(600)
    rows = await boxRows()
    const kids = rows.filter((one) => ['Pick the book', 'Book the room', 'Email the reading group'].includes(one.title))
    check('opened, its subtasks stand under it on the tree line', kids.length === 3 && kids.every((one) => one.of === parent.id), JSON.stringify(kids))
  }
  if (shots) await both(join(shots, 'box-tasks'), page)

  // 3. A list with the project on a line of its own.
  await page.click('[data-box-tab-id="inbox"]').catch(() => {})
  await page.click(EDITOR)
  await page.keyboard.press('Meta+a'); await page.keyboard.press('Backspace')
  for (const [n, line] of ['Call the dentist tomorrow', 'Book the vet on Friday', '>errands'].entries()) {
    if (n) await page.keyboard.press('Enter')
    await page.keyboard.type(line, { delay: 25 })
  }
  await page.waitForTimeout(1500)
  // ">" opens its list of places as it is typed: Escape lets it go, and the words stay.
  await page.keyboard.press('Escape').catch(() => {})
  await page.keyboard.press('Meta+Enter')
  await wait(1800)
  const after = await v('tasks')
  const made = after.filter((one) => /^(Call the dentist|Book the vet)/.test(one.title) && one.status === 'open')
  check('a task is made for each written task', made.length === 2, JSON.stringify(made.map((one) => one.title)))
  check('none is named after the place', !after.some((one) => one.title.trim().startsWith('>')), JSON.stringify(after.filter((one) => one.title.includes('>')).map((one) => one.title)))
  check('both are filed in Errands', made.length === 2 && made.every((one) => one.projectId === project), JSON.stringify(made.map((one) => one.projectId)))

  // Two screenshots in a row with words between, by ⇧⌘2: each picture lands after what came before it, the caret on a
  // line after it (the owner, 7 Dec: "the cursor is put behind the newly add image, meaning you are always adding backwards").
  await page.evaluate(() => window.api.showPrompt()); await wait(900)
  await page.click('[data-box-tab-id="inbox"]').catch(() => {})
  await page.click(EDITOR)
  await page.keyboard.press('Meta+a'); await page.keyboard.press('Backspace')
  await page.keyboard.type('Two shots', { delay: 20 })
  await page.keyboard.press('Meta+Shift+2'); await wait(1200)
  await page.keyboard.type('after the first', { delay: 20 })
  await page.keyboard.press('Meta+Shift+2'); await wait(1200)
  await page.keyboard.type('after the second', { delay: 20 })
  const order = await page.evaluate((sel) => [...document.querySelector(sel).children].map((one) => one.querySelector('img') || /^Screen, /.test(one.textContent.trim()) ? 'picture' : one.textContent.trim()).filter(Boolean), EDITOR)
  check('screenshots land in the order taken, the words after each', JSON.stringify(order) === JSON.stringify(['Two shots', 'picture', 'after the first', 'picture', 'after the second']), JSON.stringify(order))
  if (shots) await both(join(shots, 'box-shots'), page)
  await page.keyboard.press('Meta+a'); await page.keyboard.press('Backspace')

  // 4. The owner, 7 Dec ("i coudnt find the note any where on the prompt ... i eventually found the note, under
  // 'recents'"): a note kept straight into a folder (">reading-list") is out of the Inbox, and the box's Recent tab,
  // shown from the start, has it at the top.
  await v('folders:make', 'Reading list')
  await page.evaluate(() => window.api.showPrompt()); await wait(900)
  await page.click('[data-box-tab-id="inbox"]').catch(() => {})
  await page.click(EDITOR)
  await page.keyboard.press('Meta+a'); await page.keyboard.press('Backspace')
  await page.keyboard.type('A thought on filing to come back to >reading-list', { delay: 20 })
  await page.waitForTimeout(1200)
  await page.keyboard.press('Escape').catch(() => {})
  await page.keyboard.press('Meta+Enter')
  await wait(1800)
  await page.evaluate(() => window.api.showPrompt()); await wait(900)
  const tabs = await page.evaluate(() => [...document.querySelectorAll('[data-box-tab-id]')].map((one) => ({ id: one.getAttribute('data-box-tab-id'), cut: one.scrollWidth > one.clientWidth + 1 })))
  check('the box shows Recent as a tab from the start, every tab’s words whole', tabs.some((one) => one.id === 'recent') && tabs.every((one) => !one.cut), JSON.stringify(tabs))
  const inInbox = await page.evaluate(() => document.querySelector('[data-box-tab="inbox"]')?.textContent?.includes('A thought on filing') ?? false)
  await page.click('[data-box-tab-id="recent"]'); await wait(900)
  const first = await page.evaluate(() => document.querySelector('[data-box-tab="recent"]')?.textContent ?? '')
  check('kept in Reading list: not in the Inbox, and in Recent', !inInbox && first.includes('A thought on filing'), JSON.stringify({ inInbox, recent: first.slice(0, 160) }))
  if (shots) await both(join(shots, 'box-recent'), page)
  // And Home, in the main window, lists it with what you had lately: kept in a folder is not settled.
  await go('home'); await wait(1500)
  const onHome = await h.evaluate(() => document.querySelector('[role="main"]')?.textContent?.includes('A thought on filing') ?? false)
  check('Home lists the note kept in a folder with what you had lately', onHome)
} finally {
  await close()
}
done()
