// Lines in a note made tasks: three lines selected offer “3 tasks”, each becomes
// a to-do linked to its task, ticking either ticks the other; a pasted list or
// a pasted mixed page is offered nothing (the user: "if i want that ill do it
// via the selection menu"); "Sort this out" sorts a page into tasks, a link, a
// word, a saying and notes, with one Undo.
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=out-plan/main/index.js HALIGTREE_QA_AWAY=1 SHOTS=<dir> node qa/line-tasks.mjs
import { mkdirSync } from 'fs'
import { paste as pasteAs } from './pasteboard.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const dir = process.env.SHOTS ?? `${process.env.QA_DATA}/line-tasks`
mkdirSync(dir, { recursive: true })
const results = []
let errorsSeen = 0
const check = (name, ok, detail = '') => { if (c?.errors?.length > errorsSeen) { console.log('  errors so far:', c.errors.slice(errorsSeen).join(' | ')); errorsSeen = c.errors.length } results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`) }

var c = await sandbox({ width: 1100, height: 820 })
const { h, v, send } = c
const wait = (ms) => h.waitForTimeout(ms)
const tasks = () => v('tasks')
const dayDone = async () => { const at = new Date(); return (await v('notes:day', `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`)).done.map((one) => one.title) }
const looks = [['light', 'paper', 'soft'], ['dark', 'dark', 'soft'], ['brutal', 'paper', 'brutal']]
const shot = async (name) => {
  for (const [look, theme, style] of looks) {
    await h.evaluate(([t, s]) => { localStorage.setItem('theme', t); localStorage.setItem('style', s); window.dispatchEvent(new StorageEvent('storage', { key: 'theme' })); window.dispatchEvent(new StorageEvent('storage', { key: 'style' })) }, [theme, style])
    await wait(350)
    await h.screenshot({ path: `${dir}/${name}-${look}.png` })
  }
  await h.evaluate(() => { localStorage.setItem('theme', 'paper'); localStorage.setItem('style', 'soft'); window.dispatchEvent(new StorageEvent('storage', { key: 'theme' })); window.dispatchEvent(new StorageEvent('storage', { key: 'style' })) })
  await wait(250)
}
const paste = (text) => h.evaluate((t) => {
  const editor = document.querySelector('.tiptap.ProseMirror[contenteditable="true"]')
  const data = new DataTransfer()
  data.setData('text/plain', t)
  editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
}, text)

// A note with three plain lines.
const id = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [
  { type: 'paragraph', content: [{ type: 'text', text: 'Saturday' }] },
  { type: 'paragraph', content: [{ type: 'text', text: 'Pick up the frames' }] },
  { type: 'paragraph', content: [{ type: 'text', text: 'Call the plumber' }] },
  { type: 'paragraph', content: [{ type: 'text', text: 'Post the parcel' }] }
] } }))
await send('capture', id)
await wait(1500)
const editor = h.locator('.tiptap.ProseMirror[contenteditable="true"]', { hasText: 'Pick up the frames' }).first()
// Select the last three lines.
await h.evaluate(() => {
  // By their words, as a person finds them: counted down the page, the Journal's own line, still leaving, was one more.
  const [first, last] = ['Pick up the frames', 'Post the parcel'].map((words) => [...document.querySelectorAll('.tiptap.ProseMirror[contenteditable="true"] > p')].find((one) => one.textContent === words))
  const range = document.createRange()
  range.setStart(first.firstChild, 0)
  range.setEnd(last.firstChild, last.textContent.length)
  const selection = getSelection()
  selection.removeAllRanges()
  selection.addRange(range)
})
await wait(700)
const make = h.locator('[data-make-tasks]')
check('three lines selected offer “3 tasks”', await make.waitFor({ timeout: 3000 }).then(() => true, () => false), await make.innerText().catch(() => ''))
// The bar over a pick at the margin keeps to the note's own pane (22 Dec: in a note too short to scroll, it hung out over
// the sidebar).
const barAt = await h.evaluate(() => {
  const bar = document.querySelector('[data-selection-layer] > *')?.getBoundingClientRect(), pane = document.querySelector('[data-open] .tiptap.ProseMirror')?.closest('[data-pane]')?.getBoundingClientRect()
  return bar && pane ? { left: Math.round(bar.left - pane.left), right: Math.round(pane.right - bar.right) } : null
})
check('the bar over words at the margin stays inside the note’s pane', !!barAt && barAt.left >= 4 && barAt.right >= 4, JSON.stringify(barAt))
await shot('1-selected')
await make.click().catch(() => {})
await wait(1500)
let all = await tasks()
const made = ['Pick up the frames', 'Call the plumber', 'Post the parcel'].map((title) => all.find((one) => one.title === title && one.status === 'open'))
check('a task for each line', made.every(Boolean))
check('each from this note', made.every((one) => one?.fromId === id), made.map((one) => one?.fromId).join(','))
const linked = await h.locator('li[data-task-id]').count()
check('each line a to-do linked to its task', linked === 3, `${linked}`)
await editor.click({ position: { x: 5, y: 5 } }).catch(() => {})
await shot('2-linked')

// Ticking the line ticks the task.
await h.locator(`li[data-task-id="${made[1].id}"] input[type=checkbox]`).click()
await wait(1200)
check('ticking the line ticks the task', (await tasks()).find((one) => one.id === made[1].id)?.status === 'done')

// Ticking the task elsewhere ticks the line.
await v('task:done', made[2].id)
await wait(1400)
check('the task ticked elsewhere ticks the line', await h.locator(`li[data-task-id="${made[2].id}"]`).getAttribute('data-checked') === 'true')

// Its own page opened, a task made from one line holds that line only: opening it copied the whole note into its
// description, so ⌘K found every such task by any word of the note (22 Dec).
await send('task', made[0].id)
await h.waitForSelector('[data-open] [data-task-name]', { timeout: 6000 }).catch(() => {})
await wait(900)
const described = await h.evaluate(() => (document.querySelector('[data-open] [data-editor-kind="description"] .tiptap')?.innerText ?? 'no page').trim())
check('a task made from one line of a note does not take the whole note as its description', !/plumber|parcel/.test(described) && described !== 'no page', described)
await send('capture', id)
await wait(1500)

// A pasted list is offered nothing.
await editor.click()
await h.keyboard.press('Meta+ArrowDown')
await h.keyboard.press('Enter')
await paste('Oil the hinges\nReturn the drill\nSweep the porch')
await wait(900)
check('a pasted list offers nothing (no “Make 3 tasks”)', !(await h.getByRole('button', { name: /Make \d+ tasks/ }).isVisible().catch(() => false)))
check('and makes no tasks of its own', (await h.locator('li[data-task-id]').count()) === 3)

// A checklist ticked last week, made into tasks today: the ticked one is a task done already, and no task finished today
// (22 Dec: Stats, the digest and the day's page counted it as today's).
await h.keyboard.press('Meta+ArrowDown')
await h.keyboard.press('Enter')
await paste('- [x] Renew the library card\n- [ ] Buy stamps')
await wait(700)
await h.evaluate(() => {
  const [a, b] = ['Renew the library card', 'Buy stamps'].map((words) => [...document.querySelectorAll('.tiptap.ProseMirror[contenteditable="true"] li p')].find((one) => one.textContent === words)?.firstChild)
  if (a && b) getSelection().setBaseAndExtent(a, 0, b, b.length)
})
await wait(700)
await make.click({ timeout: 4000 }).catch(() => {})
await wait(1500)
const oldOnes = Object.fromEntries((await tasks()).filter((one) => /library card|Buy stamps/.test(one.title)).map((one) => [one.title, one.status]))
check('a checklist made into tasks: its ticked line is a task done already, and not one finished today',
  oldOnes['Renew the library card'] === 'done' && oldOnes['Buy stamps'] === 'open' && !(await dayDone()).includes('Renew the library card'), JSON.stringify([oldOnes, await dayDone()]))
// The bar's button pressed, the keys are still in the note: what is typed next is written there (22 Dec: they went nowhere,
// and a paste landed in the task's own line).
await h.keyboard.press('Meta+ArrowDown')
await h.keyboard.press('Enter')
await h.keyboard.type('Then lunch', { delay: 15 })
await wait(300)
const typedOn = await h.evaluate(() => [...document.querySelectorAll('.tiptap.ProseMirror[contenteditable="true"] p')].map((one) => one.textContent).filter(Boolean).slice(-2))
check('a button of the bar pressed, what is typed next is written in the note', typedOn.includes('Then lunch'), JSON.stringify(typedOn))

// A pasted mixed page is offered nothing either; "Sort this out" opens as asked.
await h.keyboard.press('Meta+ArrowDown')
await h.keyboard.press('Enter')
const mixedPage = ['Now:', '- [ ] Write the toast for Sam', '- [x] Book the hall', '  - [ ] Ring the caretaker', 'Next:', '- Choose the music', 'Bits:', '"Measure twice, cut once."', 'Words:', 'liminal', 'https://example.com/an-essay', 'Ideas:', 'A walking map of old shop signs'].join('\n')
await paste(mixedPage)
await wait(900)
// A bullet under a checklist line is a bullet (its own mark, its lines one under the other), and the plain lines after it
// in the text are lines after it here (22 Dec: they all went into the bullet, and stood side by side in columns).
const under = await h.evaluate(() => {
  const item = [...document.querySelectorAll('.tiptap.ProseMirror[contenteditable="true"] li')].findLast((one) => one.textContent.startsWith('Choose the music'))
  const line = [...document.querySelectorAll('.tiptap.ProseMirror[contenteditable="true"] p')].find((one) => one.textContent === 'Bits:')
  return { words: item?.textContent, drawn: item && getComputedStyle(item).display, below: !!item && !!line && line.getBoundingClientRect().top >= item.getBoundingClientRect().bottom - 1 }
})
check('a bullet pasted under a checklist is drawn as a bullet, and the plain lines after it are lines of their own', under.words === 'Choose the music' && under.drawn === 'list-item' && under.below, JSON.stringify(under))
check('a pasted mixed page offers nothing (no “Sort this out”)', !(await h.getByRole('button', { name: /Sort this out/ }).isVisible().catch(() => false)))
await h.evaluate(([text, origin]) => window.dispatchEvent(new CustomEvent('haligtree:sort-out', { detail: { text, origin } })), [mixedPage, id])
await wait(900)
check('the sheet opens with every line', (await h.locator('[data-sort-row]').count()) === 7, `${await h.locator('[data-sort-row]').count()}`)
const kinds = await h.locator('[data-sort-row]').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-kind')))
check('lines read as task, task, task, saying, word, link, note', kinds.join(',') === 'task,task,task,saying,word,link,note', kinds.join(','))
// The guess on each line can be changed: a chevron on the chip, ↓ on it moves to the next kind, × leaves a line out.
check('each kind chip shows it can be changed', (await h.locator('[data-kind-chip] svg').count()) === 7)
const chip = h.locator('[data-kind-chip]').nth(6)
await chip.focus()
await h.keyboard.press('ArrowUp')
await wait(200)
check('↑ on a chip changes the kind', (await h.locator('[data-sort-row]').nth(6).getAttribute('data-kind')) === 'saying')
await h.keyboard.press('ArrowDown')
await h.locator('[data-sort-row]').nth(6).locator('[data-leave]').click()
await wait(200)
check('× leaves a line out', (await h.locator('[data-sort-row]').nth(6).getAttribute('data-kind')) === 'skip')
await h.locator('[data-sort-row]').nth(6).locator('[data-leave]').click()
await wait(200)
check('and puts it back as it was', (await h.locator('[data-sort-row]').nth(6).getAttribute('data-kind')) === 'note')
// A #tag typed at a task line's end lights there, as in every other field a task is typed in; a note's line stays plain.
await h.locator('[data-sort-row]').nth(2).getByRole('textbox', { name: 'Its words' }).click()
await h.keyboard.press('End')
await h.keyboard.type(' #party', { delay: 20 })
await wait(300)
const lit = await h.locator('[data-sort-row]').evaluateAll((rows) => rows.map((row) => [...row.querySelectorAll('mark')].map((one) => one.textContent).join(' ')))
check('a #tag typed in a task line lights there, and no note line is lit', lit[2] === '#party' && lit[6] === '', JSON.stringify(lit))
// The filled button's words stand out from its fill, in every look.
const contrast = async () => h.evaluate(() => {
  const button = [...document.querySelectorAll('[data-sort-out] button')].find((one) => /Sort them/.test(one.textContent ?? ''))
  const style = getComputedStyle(button)
  const rgb = (color) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) }
  const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const [a, b] = [lum(rgb(style.color)), lum(rgb(style.backgroundColor))]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
})
for (const [look, theme, style] of looks) {
  await h.evaluate(([t, s]) => { localStorage.setItem('theme', t); localStorage.setItem('style', s); window.dispatchEvent(new StorageEvent('storage', { key: 'theme' })); window.dispatchEvent(new StorageEvent('storage', { key: 'style' })) }, [theme, style])
  await wait(400)
  const ratio = await contrast()
  check(`“Sort them” reads on its fill in ${look}`, ratio >= 4.5, ratio.toFixed(2))
}
await shot('3-sort')
const beforeCaptures = (await h.evaluate(() => window.api.captures.list())).length
await h.getByRole('button', { name: /Sort them/ }).click()
await wait(2000)
all = await tasks()
check('the tag typed in its line is the task’s own', all.some((one) => one.title === 'Choose the music #party'), JSON.stringify(all.filter((one) => /music/.test(one.title)).map((one) => one.title)))
check('tasks made, the ticked one done', all.some((one) => one.title === 'Write the toast for Sam' && one.status === 'open') && all.some((one) => one.title === 'Book the hall' && one.status === 'done'))
// It was done on the page before it was pasted: its day's page, Stats and the digest do not count it as finished today.
check('and the ticked one is no task finished today', !(await dayDone()).includes('Book the hall'), JSON.stringify(await dayDone()))
check('…and the step under it, left unticked on the page, closed with it', all.find((one) => one.title === 'Ring the caretaker')?.status === 'done', JSON.stringify(all.filter((one) => /caretaker/.test(one.title)).map((one) => one.status)))
const after = await h.evaluate(() => window.api.captures.list())
check('four kept as notes of their kinds', after.length - beforeCaptures === 4, `${after.length - beforeCaptures}`)
const undo = h.getByRole('button', { name: /undo/i }).last()
await undo.click().catch(() => {})
await wait(1500)
check('one Undo takes it all back', !(await tasks()).some((one) => one.title === 'Write the toast for Sam') && (await h.evaluate(() => window.api.captures.list())).length === beforeCaptures)

// A power user's page of 150 lines: the heading adds up each kind, a count pressed shows only its lines, and a line changed
// far down leaves the list where it was scrolled.
await h.evaluate((text) => window.dispatchEvent(new CustomEvent('haligtree:sort-out', { detail: { text, origin: null } })), ['Now:', ...Array.from({ length: 120 }, (_, n) => `- Task number ${n + 1}`), 'Bits:', ...Array.from({ length: 30 }, (_, n) => `"Saying number ${n + 1}." - Navy SEALs`)].join('\n'))
await wait(900)
const sums = (await h.locator('[data-sort-counts]').innerText()).replace(/\s+/g, ' ').trim()
const lines = h.locator('[data-sort-out] .sht-long')
await lines.hover(); await h.mouse.wheel(0, 1500); await wait(700)
const placeWas = await lines.evaluate((one) => one.scrollTop)
await h.locator('[data-kind-chip]').nth(10).focus(); await h.keyboard.press('ArrowDown'); await wait(500)
const placeNow = await lines.evaluate((one) => one.scrollTop)
await h.locator('[data-sort-only="saying"]').click(); await wait(500)
const onlyKinds = await h.locator('[data-sort-row]').evaluateAll((rows) => [...new Set(rows.map((row) => row.dataset.kind))].join())
check('150 lines: the heading adds up each kind, one changed far down keeps the list where it was, and a count pressed shows only its lines', /120 tasks/.test(sums) && /30 sayings/.test(sums) && placeWas > 1000 && Math.abs(placeNow - placeWas) < 45 && onlyKinds === 'saying', JSON.stringify({ sums, placeWas, placeNow, onlyKinds }))
await h.keyboard.press('Escape'); await wait(500)
// Quick capture: a pasted list or mixed page is offered nothing there either.
const { page } = c
// ⌘A grows the pick a step at a time, as Obsidian's does (the line, its block, its list, the note): a person clearing
// the box presses it until all of it is picked, then ⌫.
const clearBox = async () => {
  for (let press = 0; press < 8 && await page.evaluate(() => (document.querySelector('.tiptap.ProseMirror[contenteditable="true"]')?.textContent ?? '').length > 0); press++) {
    for (let step = 0; step < 6; step++) await page.keyboard.press('Meta+a')
    await page.keyboard.press('Backspace')
  }
}
await page.evaluate(() => window.api.showPrompt())
await page.waitForTimeout(800)
await page.evaluate((t) => {
  const editor = document.querySelector('.tiptap.ProseMirror[contenteditable="true"]')
  editor.focus()
  const data = new DataTransfer()
  data.setData('text/plain', t)
  editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
}, 'Buy bulbs\nFix the shed door')
await page.waitForTimeout(700)
check('the box offers nothing for a pasted list', !(await page.getByRole('button', { name: /Make \d+ tasks/ }).isVisible().catch(() => false)))
await page.screenshot({ path: `${dir}/4-box-list.png` })
await clearBox()
await page.evaluate((t) => {
  const editor = document.querySelector('.tiptap.ProseMirror[contenteditable="true"]')
  const data = new DataTransfer()
  data.setData('text/plain', t)
  editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
}, ['Now:', '- [ ] Ring the vet', '- [ ] Order the paint', 'Bits:', '"Little by little, a little becomes a lot."', 'Words:', 'sonder', 'Ideas:', 'A shelf for borrowed books'].join('\n'))
await page.waitForTimeout(900)
await page.screenshot({ path: `${dir}/5-box-mixed.png` })
check('the box offers nothing for a pasted mixed page', !(await page.getByRole('button', { name: /Sort this out/ }).isVisible().catch(() => false)))

// A list typed out in quick capture is offered as tasks at its third line.
await page.evaluate(() => window.api.showPrompt())
await page.waitForTimeout(700)
await clearBox()
await page.keyboard.type('- Mend the fence', { delay: 10 })
await page.keyboard.press('Enter')
await page.keyboard.type('Paint the gate', { delay: 10 })
await page.keyboard.press('Enter')
await page.keyboard.type('Oil the lock', { delay: 10 })
await page.waitForTimeout(700)
await page.screenshot({ path: `${dir}/6-box-typed.png` })
check('a list typed in the box is offered as tasks', await page.getByRole('button', { name: /Make 3 tasks/ }).isVisible().catch(() => false))
await clearBox()
await page.keyboard.press('Escape')

// A list pasted into Today's “Add a task” line is a task a line.
await h.evaluate(() => localStorage.setItem('view:tasks:today', JSON.stringify({ sort: 'manual', group: 'when' })))
await c.go('today')
await wait(900)
await h.locator('form input[data-task-input]').first().click()
await h.evaluate((t) => {
  const field = document.querySelector('form input[data-task-input]')
  const data = new DataTransfer()
  data.setData('text/plain', t)
  field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
}, '- Wash the car\n  - Buy sponges\n- Clean the windows')
await wait(1500)
const car = (await tasks()).find((one) => one.title === 'Wash the car')
const everyTask = await tasks()
// A step is a light subtask: a task row of its own under its task (stepOf).
const kids = car ? everyTask.filter((one) => one.stepOf === car.id).map((one) => one.title) : []
check('a list pasted into “Add a task” is a task a line, with steps', !!car && kids.length === 1 && kids[0] === 'Buy sponges' && everyTask.some((one) => one.title === 'Clean the windows' && !one.stepOf), JSON.stringify([car?.title, kids]))

// A list written into a goal's log is a log a line.
const goal = (await v('items', 'goal')).find((one) => !one.closedAt && !one.archivedAt)
if (goal) {
  const before = (await v('glosses', goal.id)).length
  await send('goal', goal.id)
  await wait(1500)
  await h.locator('[data-log-field] [contenteditable="true"]').fill('- Ran three miles\n- Stretched after')
  await h.locator('[data-log-field] [contenteditable="true"]').press('Enter')
  await wait(1200)
  check('a goal’s tab wears the goal’s own mark, not a note’s', await h.evaluate(() => { const tab = document.querySelector('[data-tab] [role="tab"][aria-selected="true"]'); return !!tab?.querySelector('.lucide-flag, .lucide-telescope, .lucide-snowflake') && !tab.querySelector('.lucide-file-text') }))
  check('a list in a goal’s log is a log a line', (await v('glosses', goal.id)).length === before + 2)
  // A picture pasted into the goal's log (a screenshot of a recruiter's email, say) waits small in the box, and Enter
  // keeps it with the words as one log, drawn in the log list: a task's session log takes pictures, so a goal's does
  // too (the owner, 20 Dec: "how come logs on tasks support images but goals dont?").
  await h.locator('[data-log-field] [contenteditable="true"]').click()
  await h.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 320, height: 200 }); const g = c.getContext('2d')
    g.fillStyle = '#c96'; g.fillRect(0, 0, 320, 200)
    const blob = await new Promise((done) => c.toBlob(done, 'image/png'))
    const data = new DataTransfer(); data.items.add(new File([blob], 'Offer.png', { type: 'image/png' }))
    document.querySelector('[data-log-field] [contenteditable="true"]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  })
  await wait(1200)
  const waiting = await h.locator('[data-log-picture] img').count()
  await shot('goal-log-picture-waiting')
  await h.locator('[data-log-field] [contenteditable="true"]').fill('The offer came in')
  await h.locator('[data-log-field] [contenteditable="true"]').press('Enter')
  await wait(1500)
  const kept = ((await v('item', goal.id))?.glosses ?? []).find((one) => one.body === 'The offer came in')
  await shot('goal-log-picture-kept')
  // A kept log's picture goes to the row of pictures above the logs, with its day, as a tag's page gathers its notes'
  // pictures; the log itself is its words, one line, with a mark that says a picture is there (the owner, 20 Dec: "at
  // scale ... like the tags page, where it becomes its own row"). A tile opens the picture big, never ringed as picked.
  const keptRow = await h.evaluate((id) => {
    const row = [...document.querySelectorAll('[data-line-id]')].find((one) => one.textContent.includes('The offer came in'))
    const tile = document.querySelector(`[data-picture-row] [data-picture-tile="${id}"]`)
    return { tall: row ? Math.round(row.getBoundingClientRect().height) : null, inRow: row ? [...row.querySelectorAll('img')].filter((one) => one.getBoundingClientRect().width > 0).length : null, mark: row ? row.querySelectorAll('[data-log-picture-mark]').length : 0, tile: !!tile && tile.getBoundingClientRect().width > 40, day: tile?.textContent.trim() ?? null }
  }, kept?.id ?? '')
  await h.locator(`[data-picture-row] [data-picture-tile="${kept?.id ?? ''}"]`).click()
  await wait(900)
  const keptLooked = await h.locator('.mf-look[role="dialog"]').count()
  await h.keyboard.press('Escape')
  await wait(800)
  const ringed = await h.locator('[data-line-id] [data-clue-note] img.ProseMirror-selectednode').count()
  check('a kept log’s picture sits in the row above the logs with its day, the log one line of words with a mark, and the tile opens it big', keptRow.tall !== null && keptRow.tall < 48 && keptRow.inRow === 0 && keptRow.mark === 1 && keptRow.tile && /\d/.test(keptRow.day ?? '') && keptLooked === 1 && !ringed, JSON.stringify({ ...keptRow, keptLooked, ringed }))
  const drawn = keptRow.tile
  check('a picture pasted into a goal’s log waits in the box, and is kept with its words as one log, shown in the list',
    waiting === 1 && kept?.body === 'The offer came in' && JSON.stringify(kept?.doc ?? '').includes('"image"') && drawn, JSON.stringify({ waiting, body: kept?.body, doc: !!kept?.doc, drawn }))
  // The same picture copied from a note (its link in the HTML, and itself as Markdown in the plain text, as a real
  // copy brings it: extensions/plain-copy.ts) is taken too,
  // the same stored picture, never "Only words go here" (the owner, 20 Dec, copying a goal note's picture into its log).
  // Copied for real: a picture pasted into the goal's notes, clicked, and copied with a copy event of the probe's own
  // (never the Mac's clipboard), then that same copy pasted into the log.
  await h.locator('[data-goal-words] .tiptap').click()
  await h.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 300, height: 180 }); const g = c.getContext('2d')
    g.fillStyle = '#69c'; g.fillRect(0, 0, 300, 180)
    const blob = await new Promise((done) => c.toBlob(done, 'image/png'))
    const data = new DataTransfer(); data.items.add(new File([blob], 'Email.png', { type: 'image/png' }))
    document.querySelector('[data-goal-words] .tiptap').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  })
  await wait(1500)
  const src = await h.locator('[data-goal-words] img').first().getAttribute('src').catch(() => '')
  await h.locator('[data-goal-words] img').first().click()
  await wait(300)
  await h.evaluate(() => {
    const data = new DataTransfer()
    document.querySelector('[data-goal-words] .tiptap').dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true }))
    window.__copied = { html: data.getData('text/html'), text: data.getData('text/plain') }
  })
  await h.locator('[data-log-field] [contenteditable="true"]').click()
  await h.evaluate(() => {
    const data = new DataTransfer(); data.setData('text/html', window.__copied.html); data.setData('text/plain', window.__copied.text)
    document.querySelector('[data-log-field] [contenteditable="true"]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  })
  await wait(1000)
  const copied = await h.locator('[data-log-picture] img').getAttribute('src').catch(() => null)
  const refused = await h.getByText('Only words go here').count()
  await shot('goal-log-picture-copied')
  // The waiting picture opens big in the picture viewer, as a picture in a note does, and Escape puts it back (the
  // owner, 20 Dec: "why cant i peak? we already have peak functionliaty on note images").
  await h.locator('[data-log-picture-look]').click()
  await wait(700)
  const looked = await h.locator('.mf-look[role="dialog"]').count()
  await shot('goal-log-picture-look')
  await h.keyboard.press('Escape')
  await wait(800)
  const putBack = await h.locator('.mf-look[role="dialog"]').count()
  check('the picture waiting in a goal’s log opens big in the picture viewer, and Escape puts it back', looked === 1 && putBack === 0, JSON.stringify({ looked, putBack }))
  // A picture carried over the log box lights it and says where it goes, as every place that takes a carried thing
  // does, and dropped it waits in the box with no "Only words" notice (the owner, 20 Dec: "why does nothing hint to me
  // being able to drop when i right on top?").
  await h.locator('[data-log-picture] button[aria-label="Leave it out"]').click().catch(() => {})
  await wait(300)
  const dropped = await h.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 200, height: 120 }); const g = c.getContext('2d')
    g.fillStyle = '#9c6'; g.fillRect(0, 0, 200, 120)
    const blob = await new Promise((done) => c.toBlob(done, 'image/png'))
    const data = new DataTransfer(); data.items.add(new File([blob], 'Carried.png', { type: 'image/png' }))
    const box = document.querySelector('[data-log-box] [contenteditable="true"]')
    box.dispatchEvent(new DragEvent('dragenter', { dataTransfer: data, bubbles: true, cancelable: true }))
    box.dispatchEvent(new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }))
    await new Promise((done) => setTimeout(done, 300))
    const lit = document.querySelector('[data-log-box]').hasAttribute('data-carrying') && !!document.querySelector('[data-log-drop-hint]')
    box.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }))
    return { lit }
  })
  await wait(1200)
  const droppedIn = await h.locator('[data-log-picture] img').count()
  const droppedRefused = await h.getByText('Only words go here').count()
  check('a picture carried over a goal’s log lights the box with where it goes, and dropped it waits there, with no refusal',
    dropped.lit && droppedIn === 1 && !droppedRefused, JSON.stringify({ ...dropped, droppedIn, droppedRefused }))
  // Its page scrolled down to the log: its “…” stays in reach over the words, as a note's row does, and the words fade out
  // under it. The row went with them, and the goal's name was cut across at the page's edge (22 Dec frames).
  const scrolled = await h.evaluate(async () => {
    const open = document.querySelector('[data-open]')
    const words = open.querySelector('[data-grow]')
    const row = open.querySelector('[data-note-head]')
    const was = words.scrollTop
    words.scrollTop = 200
    await new Promise((done) => setTimeout(done, 300))
    const said = { scrolled: words.scrollTop, row: Math.round(row.getBoundingClientRect().bottom), words: Math.round(words.getBoundingClientRect().top), page: Math.round(open.getBoundingClientRect().top), fade: getComputedStyle(words).getPropertyValue('--mf-less') }
    words.scrollTop = was
    return said
  })
  check('a goal’s page scrolled keeps its row of buttons over the words, which fade under it',
    scrolled.scrolled > 60 && scrolled.row > scrolled.page + 20 && scrolled.words >= scrolled.row - 1 && parseFloat(scrolled.fade) > 0, JSON.stringify(scrolled))
  // Hovering a square in the goal's heatmap keeps its month lit and dims the other months, as the month's name lights
  // over them (the owner, 20 Dec: "while hovering, the other months' blocks dim a bit except current").
  const cells = h.locator('[data-heat-grid] [data-day]')
  const first = await cells.first().getAttribute('data-day')
  const otherDay = await h.evaluate((m) => [...document.querySelectorAll('[data-heat-grid] [data-day]')].map((one) => one.dataset.day).find((day) => day.slice(0, 7) !== m), first?.slice(0, 7))
  await cells.first().hover()
  await wait(600)
  const dim = await h.evaluate(({ first, otherDay }) => {
    const op = (day) => Number(getComputedStyle(document.querySelector(`[data-heat-grid] [data-day="${day}"]`)).opacity)
    return { mine: op(first), other: otherDay ? op(otherDay) : null }
  }, { first, otherDay })
  await shot('goal-heat-month-hover')
  check('hovering a square in a goal’s heatmap keeps its month lit and dims the other months', dim.mine === 1 && dim.other !== null && dim.other < 0.6, JSON.stringify(dim))
  // On to the next square: those two are drawn, not the whole road. Every square's date was worked out again for each one
  // the pointer crossed, 33 ms a square on a year (23 Dec), two dates and more for each; the dates made are counted, which a busy Mac cannot change.
  await h.evaluate(() => { const real = window.Date; window.__dates = 0; window.Date = new Proxy(real, { construct: (of, given) => (window.__dates++, new of(...given)) }); window.__realDate = real })
  await cells.nth(1).hover()
  await wait(300)
  const crossed = await h.evaluate(() => { window.Date = window.__realDate; return { dates: window.__dates, squares: document.querySelectorAll('[data-heat-grid] [data-day]').length, on: document.querySelector('[data-heat-grid] [data-on]')?.dataset.day } })
  check('the pointer crossing a heatmap’s square draws that square, not every day of it again', !!crossed.on && crossed.on !== first && crossed.squares > 20 && crossed.dates < crossed.squares, JSON.stringify(crossed))
  check('a picture copied from a note and pasted into a goal’s log waits in the box as the same picture',
    !!src && copied === src && !refused, JSON.stringify({ src, copied, refused, clip: await h.evaluate(() => window.__copied) }))
} else check('a goal to log on', false)

// Goals as a Table, as Review's cards are (the owner, 20 Dec): an everyday user switches the view in Display, reads both
// parts, changes a goal's colour from its row's dot without opening it, then a power user walks the rows on keys.
// Goals from the sidebar, as a person goes there from Home: its list (the goal logged on above was opened on a page of its own).
await c.go('home')
await wait(1000)
await h.locator('aside').locator('button, [role="button"], a, [data-row]', { hasText: /^Goals/ }).first().click()
await wait(1500)
// With a goal open beside the list (as the owner keeps it) the line is narrow and Display sits behind ⋯: opened by it at
// once where it is all the ⋯ holds, else its line "Display…".
const display = async () => {
  for (let i = 0; i < 40 && !(await h.locator('[data-display]:visible, [data-fit-more]:visible').count()); i++) await wait(250)
  if (await h.locator('[data-display]:visible').count()) await h.locator('[data-display]:visible').first().click()
  else {
    await h.locator('[data-fit-more]:visible').first().click()
    await wait(300)
    if (await h.locator('[data-fit-menu]').count()) await h.locator('[data-fit-menu] [role^="menuitem"]', { hasText: /^Display…/ }).first().click()
  }
  await wait(400)
}
await display()
await h.locator('[data-slot="popover-content"] button', { hasText: 'Table' }).first().click()
await wait(300)
await h.keyboard.press('Escape')
await wait(500)
// The Table comes flat, nearest day first, and a click on a column's name sorts it by that, the next click the other way
// (the owner, 21 Dec: "it feels like a grouping you chose for me and id really like an option to just have a flat,
// sortable list"); the two parts are a choice under Display's Grouping.
const flat = () => h.evaluate(() => ({
  parts: document.querySelectorAll('[data-goals-table] section').length,
  heads: document.querySelectorAll('[data-goals-table] [data-table-head]').length,
  names: [...document.querySelectorAll('[data-goals-table] [data-goal-row] [data-goal-name]')].map((one) => one.textContent),
  days: [...document.querySelectorAll('[data-goals-table] [data-goal-row] [data-goal-left]')].map((one) => (one.textContent === 'Today' ? 0 : Number(one.textContent.replace('−', '-').replace(/[^\d-]/g, ''))))
}))
const came = await flat()
const head = h.locator('[data-goals-table] [data-sort-column="Goal"]')
await head.click(); await wait(400)
const named = await flat()
await head.click(); await wait(400)
const turned = await flat()
await shot('goals-table-flat')
const az = [...came.names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
check('Goals switched to Table is one flat list, nearest day first, and its “Goal” head sorts it A to Z, then Z to A',
  came.names.length > 2 && !came.parts && came.heads === 1 && came.days.every((one, at) => !at || one >= came.days[at - 1]) &&
  JSON.stringify(named.names) === JSON.stringify(az) && JSON.stringify(turned.names) === JSON.stringify([...az].reverse()), JSON.stringify({ came, named: named.names, turned: turned.names }))
await h.locator('[data-goals-table] [data-sort-column="Days left"]').click(); await wait(300)
// A goal hardly begun is seen to have begun: its line of the time gone shows a start, never an empty line beside "2%".
const starts = await h.evaluate(() => [...document.querySelectorAll('[data-goals-table] [data-goal-gone] [role=progressbar]')].map((bar) => ({ at: Number(bar.getAttribute('aria-valuenow')), px: Math.round((bar.querySelector('[data-bar-fill]').getBoundingClientRect().right - bar.getBoundingClientRect().left) * 10) / 10 })))
check('every goal under way shows some of its line filled, however little', starts.some((one) => one.at > 0 && one.at < 5) && starts.every((one) => !one.at || one.px >= 3), JSON.stringify(starts))
// A person drags a goal up or down the table to put it in order, as in every list (the owner, 22 Dec: "why cant i drag to
// order here?" ... "in a way consisstent with other pages"): sorted by day, the card says it also becomes your order, and
// Undo gives the day's order back. Then ⌥↑ steps the keyboard's row, and nothing opens on the way.
{
  const order = async () => (await flat()).names
  const sortSaid = () => h.evaluate(() => document.querySelector('[data-display]')?.textContent.replace(/\s+/g, ' ').trim() ?? '')
  const carry = async (from, to, name) => {
    const rows = h.locator('[data-goals-table] [data-goal-row]')
    const [a, b] = [await rows.nth(from).boundingBox(), await rows.nth(to).boundingBox()]
    await h.mouse.move(a.x + 160, a.y + a.height / 2); await h.mouse.down()
    await h.mouse.move(a.x + 164, a.y + a.height / 2 + 8, { steps: 3 }); await h.mouse.move(b.x + 164, b.y + b.height / 2, { steps: 14 }); await wait(500)
    const words = await h.evaluate(() => ({ card: [...document.querySelectorAll('[data-lifted] [data-drag-label]')].at(-1)?.textContent ?? '', line: !!document.querySelector('[data-goals-table] [data-drop-room]') }))
    if (name) await shot(name)
    await h.mouse.up(); await wait(900)
    return words
  }
  const day = await order()
  const said = await carry(0, 2, 'goals-table-carried')
  const mine = await order()
  const label = await sortSaid()
  const undo = h.locator('[data-toast]', { hasText: 'Moved, into your own order' }).locator('button', { hasText: 'Undo' }).first()
  const offered = await undo.count()
  await undo.click({ timeout: 3000 }).catch(() => {}); await wait(900)
  const back = await order()
  const again = await carry(3, 1)
  const second = await order()
  await h.locator('[data-goals-table] [data-goal-row]').nth(0).hover(); await h.keyboard.press('ArrowDown'); await wait(200)
  const at = await h.evaluate(() => [...document.querySelectorAll('[data-goals-table] [data-goal-row]')].findIndex((one) => one.hasAttribute('data-cursor')))
  await h.keyboard.press('Alt+ArrowDown'); await wait(900)
  const stepped = await order()
  const swapped = second.map((one, n) => (n === at ? second[at + 1] : n === at + 1 ? second[at] : one))
  check('a goal dragged in the table goes where it is let go, in your own order from then on, and Undo gives the day\'s order back',
    JSON.stringify(mine) === JSON.stringify([day[1], day[2], day[0], ...day.slice(3)]) && /Your order/.test(said.card) && said.line && offered === 1 && JSON.stringify(back) === JSON.stringify(day)
      && JSON.stringify(second) === JSON.stringify([day[0], day[3], day[1], day[2], ...day.slice(4)]) && !(await h.locator('[data-goal-row][data-open]').count()), JSON.stringify({ day, said, mine, label, offered, back, again, second }))
  check('⌥↓ moves the goal under the keyboard\'s mark one place down', at >= 0 && JSON.stringify(stepped) === JSON.stringify(swapped), JSON.stringify({ at, second, stepped }))
  await h.locator('[data-goals-table] [data-sort-column="Days left"]').click(); await wait(300)
}
await display()
await h.locator('[data-panel-row]', { hasText: 'Grouping' }).locator('button').first().click(); await wait(400)
await h.locator('[data-slot="dropdown-menu-content"] [role^="menuitem"]', { hasText: /^Needs you now/ }).first().click(); await wait(400)
for (let i = 0; i < 3 && (await h.locator('[data-slot="popover-content"], [data-slot="dropdown-menu-content"]').count()); i++) { await h.keyboard.press('Escape'); await wait(300) }
const needRows = await h.locator('[data-goals-table] [data-need-you] [data-goal-row]').count()
const restRows = await h.locator('[data-goals-table] [data-goals-rest] [data-goal-row]').count()
check('Grouping “Needs you now” shows both parts as rows under the one head', needRows > 0 && restRows > 0 && (await flat()).heads === 1, JSON.stringify({ needRows, restRows }))
const row = h.locator('[data-goals-rest] [data-goal-row]').first()
const rowId = await row.getAttribute('data-goal-row')
// Which row it is now, or none: read at once, never waited for (no row open is an answer, and each took half a minute).
const rowNow = (which) => h.evaluate((which) => document.querySelector(which)?.getAttribute('data-goal-row') ?? null, which)
const openBefore = await rowNow('[data-goal-row][data-open]')
await row.locator('[data-goal-dot]').click()
await wait(500)
const swatch = h.locator('[data-goal-colours] [data-goal-swatch]:not([aria-pressed="true"])').first()
const colour = await swatch.getAttribute('data-goal-swatch').catch(() => null)
const beaconShown = await h.locator('[data-goal-colours] [data-goal-beacon]').count()
await shot('goals-table-colours')
await swatch.click().catch(() => {})
await wait(1000)
const coloured = (await v('item', rowId))?.goalColor
const openAfter = await rowNow('[data-goal-row][data-open]')
check('a row’s dot changes its colour in place, with On screen beside it, the goal left unopened',
  !!colour && coloured === colour && beaconShown === 1 && openAfter === openBefore, JSON.stringify({ colour, coloured, beaconShown, openBefore, openAfter }))
await h.keyboard.press('Escape')
await wait(400)
await shot('goals-table')
// Two goals picked: one run with round outer corners, as in every list, and no hairline where a row is lit (the owner,
// 22 Dec: "corners should be rounded to follow the standard of other pages").
{
  const rows = h.locator('[data-goals-table] [data-goals-rest] [data-goal-row]')
  for (const n of [1, 2]) await rows.nth(n).click({ modifiers: ['Meta'], position: { x: 200, y: 12 } })
  await wait(400)
  const run = await rows.evaluateAll((all) => all.slice(0, 4).map((one) => { const s = getComputedStyle(one); return [one.hasAttribute('data-picked') ? 'picked' : '', parseFloat(s.borderTopLeftRadius) > 2 ? 'round' : 'square', parseFloat(s.borderBottomRightRadius) > 2 ? 'round' : 'square', getComputedStyle(one, '::after').opacity] }))
  await shot('goals-table-picked')
  check('goals picked in the table are one run with round outer corners, no hairline touching it',
    run[1].join() === 'picked,round,square,0' && run[2].join() === 'picked,square,round,0' && run[0][3] === '0' && run[3][3] !== '0' && !run[0][0], JSON.stringify(run))
  await h.keyboard.press('Escape'); await wait(400)
}
const ids = await h.locator('[data-goals-table] [data-goal-row]').evaluateAll((rows) => rows.map((one) => one.getAttribute('data-goal-row')))
const from = ids.indexOf(await rowNow('[data-goal-row][data-cursor]'))
await h.keyboard.press('ArrowDown')
await wait(300)
await h.keyboard.press('Enter')
await wait(1200)
const opened = await rowNow('[data-goal-row][data-open]')
check('↓ then ↵ opens the next goal in the table', !!opened && opened === ids[Math.min(from + 1, ids.length - 1)], JSON.stringify({ from, opened, next: ids[from + 1] }))
// Beside the goal just opened, the list dragged as narrow as it goes: every goal's name is still whole and its days left
// beside it, the other columns gone (the owner, 21 Dec: names cut to “l…” and “g..”).
// In a window wide enough for the two side by side: at 1100px an open goal has the page to itself.
await c.size(1360, 820); await wait(500)
const grip = await h.locator('[aria-label="Drag to resize the list"]:visible').first().boundingBox()
await h.mouse.move(grip.x + grip.width / 2, grip.y + 300); await h.mouse.down(); await h.mouse.move(grip.x - 500, grip.y + 300, { steps: 8 }); await h.mouse.up(); await wait(500)
const narrow = await h.evaluate(() => {
  const box = document.querySelector('[data-goals-table]')
  const names = [...box.querySelectorAll('[data-goal-name]')]
  const cut = names.filter((one) => one.scrollWidth > one.clientWidth + 1 || one.scrollHeight > one.clientHeight + 1).map((one) => one.textContent)
  return { wide: Math.round(box.getBoundingClientRect().width), names: names.length, cut, days: [...box.querySelectorAll('[data-goal-left]')].filter((one) => one.getBoundingClientRect().width).length }
})
await shot('goals-table-narrow')
check('beside an open goal, at the narrowest the list gets, no goal\'s name is cut and its days left stand by it', narrow.names > 2 && !narrow.cut.length && narrow.days === narrow.names, JSON.stringify(narrow))
// The hand on that edge as another app comes forward (⌘⇥ mid-drag): the list lets go there and then, and never follows
// the pointer once it is back with no button held (the owner, 16 Dec, on the sidebar's: "it stuck and stayed enabled").
{
  const wideNow = () => h.evaluate(() => Math.round(document.querySelector('[data-goals-table]').getBoundingClientRect().width))
  // With no room to move (the list at its least, and at the most this window gives it) the edge offers no drag; in a wider one it does.
  const offers = async () => {
    const edge = await h.locator('[aria-label="Drag to resize the list"]:visible').first().boundingBox()
    await h.mouse.move(edge.x - 60, edge.y + 200); await h.mouse.move(edge.x + edge.width / 2, edge.y + 200); await wait(200)
    return h.evaluate(() => getComputedStyle([...document.querySelectorAll('[aria-label="Drag to resize the list"]')].find((one) => one.getClientRects().length)).cursor)
  }
  // 1230px: about the narrowest window that still shows the two side by side, where the most and the least are 10px apart.
  await c.size(1230, 820); await wait(500)
  const tight = await offers()
  await c.size(1640, 820); await wait(500)
  const roomy = await offers()
  check('a list\'s edge offers the drag only where there is room for it', tight === 'default' && roomy === 'col-resize', JSON.stringify({ tight, roomy }))
  const at = await h.locator('[aria-label="Drag to resize the list"]:visible').first().boundingBox()
  await h.mouse.move(at.x + at.width / 2, at.y + 300); await h.mouse.down(); await h.mouse.move(at.x + 30, at.y + 300, { steps: 4 }); await wait(200)
  const held = await wideNow()
  await h.evaluate(() => window.dispatchEvent(new Event('blur')))
  await h.mouse.move(at.x + 220, at.y + 300, { steps: 6 }); await wait(300)
  const after = await wideNow()
  const lit = await h.evaluate(() => document.documentElement.hasAttribute('data-resizing'))
  await h.mouse.up(); await wait(200)
  check("a list's edge held as another app comes forward is let go: it never stays stuck to the pointer", held > narrow.wide && after === held && !lit, JSON.stringify({ was: narrow.wide, held, after, lit }))
}
// What makes a goal stands whole at the foot of that list (the owner, 20 Dec: "move 'new goal' to here … at the bottom"),
// clear of the round ↓ and of the tabs, and no “New note” floats on a page of goals.
const foot = await h.evaluate(() => {
  const box = (one) => (one && one.checkVisibility() ? one.getBoundingClientRect() : null)
  const button = document.querySelector('[data-list-foot] [data-new-goal]')
  const at = box(button), list = button?.closest('section').getBoundingClientRect()
  const over = [...document.querySelectorAll('[data-float-switch], [data-more-below] button')].map(box).filter((one) => one && at && one.left < at.right && one.right > at.left && one.top < at.bottom && one.bottom > at.top)
  return { says: button?.textContent, inList: !!at && at.left >= list.left && at.right <= list.right && list.bottom - at.bottom < 40, over: over.length, note: !!box(document.querySelector('button[data-new]')) }
})
check('beside an open goal, “New goal” stands whole at the list\'s foot, on nothing else, and no “New note” with it', foot.says === 'New goal' && foot.inList && !foot.over && !foot.note, JSON.stringify(foot))

// A first-timer wants that goal on another day and called something else, and looks in its row's menu (the owner, 20 Dec:
// "how do i update the date of a goal?", "how do i update the name of the goal?").
const goalMenu = async (words) => { await h.locator('[data-goal-row][data-open]').click({ button: 'right' }); await wait(400); await h.getByRole('menuitem', { name: words }).first().click(); await wait(900) }
await goalMenu(/^Change its day/)
await h.keyboard.type('31 dec 2031'); await wait(300); await h.keyboard.press('Enter'); await wait(900)
await goalMenu(/^Rename/)
await h.keyboard.type('A name of my own'); await h.keyboard.press('Enter'); await wait(900)
const renamed = await v('item', opened)
const dayShown = await h.locator('[data-open] [data-goal-for]').first().textContent().catch(() => null)
check('a goal\'s row has “Change its day…” and “Rename”: the day typed and the name typed are the goal\'s, and its page says the day', renamed?.title === 'A name of my own' && renamed?.goalAt === '2031-12-31' && dayShown === 'For 31 Dec 2031',
  JSON.stringify({ title: renamed?.title, goalAt: renamed?.goalAt, dayShown }))
// They paste a picture into its notes and click it: its bar stands on the notes, not over “Why it matters” above them, the
// alignment it says is the one it has, and “Left” puts it at the left (the owner, 20 Dec, a picture in a goal's notes).
const tallPicture = await h.evaluate(async () => {
  const c = Object.assign(document.createElement('canvas'), { width: 240, height: 420 }); const g = c.getContext('2d')
  g.fillStyle = '#7a2e1f'; g.fillRect(0, 0, 240, 420)
  return [...new Uint8Array(await (await new Promise((done) => c.toBlob(done, 'image/png'))).arrayBuffer())]
})
await h.locator('[data-goal-words] .tiptap').first().click(); await wait(300)
await pasteAs(h, { files: [{ name: 'Mail.png', type: 'image/png', bytes: tallPicture }] }); await wait(1200)
await h.locator('[data-goal-words] .tiptap > img').first().click(); await wait(800)
await h.locator('[aria-label="Align"]:visible').first().click(); await wait(400)
const pictureNow = () => h.evaluate(() => {
  const notes = document.querySelector('[data-goal-words] .tiptap'), pic = notes.querySelector(':scope > img').getBoundingClientRect(), box = notes.getBoundingClientRect()
  const bar = [...document.querySelectorAll('.tiptap-toolbar')].find((one) => one.querySelector('[aria-label="Size"]') && one.checkVisibility())?.getBoundingClientRect()
  return { lit: document.querySelector('[data-image-choices] [data-active-state="on"]')?.getAttribute('aria-label') ?? null, middle: Math.round((pic.left + pic.right - box.left - box.right) / 2), left: Math.round(pic.left - box.left), over: bar ? Math.round(box.top - bar.top) : null }
})
const pasted = await pictureNow()
await shot('goal-picture')
await h.locator('[data-image-choices] [aria-label="Align left"]').click(); await wait(500)
const lefted = await pictureNow()
check('a picture in a goal\'s notes: its bar stays on the notes, says the middle it stands in, and “Left” puts it at the left', pasted.over !== null && pasted.over <= 0 && pasted.lit === 'Align center' && Math.abs(pasted.middle) < 3 && lefted.left < 8,
  JSON.stringify({ pasted, lefted }))
await h.keyboard.press('Escape'); await wait(300)

// An everyday user keeping a habit as a repeating task opens it to see how they are doing (the owner, 20 Dec: "a
// habit's streak barely shows", then "fix and implement"): the run in a row and every day done on the year's grid of
// days, as a goal's page shows its logs, not four weeks of squares.
{
  // As a person finds it: Tasks in the sidebar, the “Routines” tab at the top of Tasks, then its row. Today held no such
  // row by the time this step ran (it is done for the day in the example book), so the step never reached the task.
  await h.locator('aside [data-side-row]', { hasText: /^Tasks/ }).first().click()
  await wait(1300)
  // Today's week strip: every running task's name reads whole, its words inside the strip, wherever in the week it
  // starts (the owner, 20 Dec: "meetups", starting on the Sunday at the strip's right end, was cut to "m.").
  const names = await h.evaluate(() => {
    const strip = document.querySelector('[data-span-strip]')?.getBoundingClientRect()
    return [...document.querySelectorAll('[data-span-name]')].map((one) => {
      const words = one.querySelector('span')
      const box = one.getBoundingClientRect()
      return { name: words?.textContent ?? '', cut: !!words && words.scrollWidth > words.clientWidth + 1, out: !!strip && (box.left < strip.left - 1 || box.right > strip.right + 1) }
    })
  })
  check('Today\'s week strip: every running task\'s name reads whole, inside the strip', names.length > 0 && names.every((one) => !one.cut && !one.out), JSON.stringify(names))
  await h.getByRole('tab', { name: 'Routines', exact: true }).first().click()
  await wait(900)
  // Found by its words on the page, as a person finds it.
  const routine = h.getByText('Read twenty pages before bed', { exact: true }).first()
  const listed = await routine.waitFor({ timeout: 8000 }).then(() => true, () => false)
  check('Tasks › Routines lists the habit kept as a repeating task', listed)
  if (listed) await routine.click()
  await wait(1500)
  const habit = await h.evaluate(() => {
    const box = document.querySelector('[data-routine-numbers]')
    return box ? { run: box.querySelector('[data-routine-run]')?.textContent ?? '', days: box.querySelectorAll('[data-routine-days] [data-mark], [data-routine-days] [data-day]').length } : null
  })
  check('a habit kept as a repeating task shows its run in a row and its days done on the year\'s grid', !!habit && /in a row/.test(habit.run) && habit.days > 28, JSON.stringify(habit))
  await shot('habit-task')
  await h.keyboard.press('Escape'); await wait(300)
}

// The Inbox with what is dealt with shown too, a note open beside it: each task's name takes its row's room, cut only where
// something stands after it (an unseen “+ time” held 60px of every row), and the tick box's words stay inside the list (22 Dec).
{
  await c.go('inbox'); await wait(800)
  await h.locator('[data-sorted-too]').filter({ visible: true }).first().click(); await wait(1000)
  await h.locator('[data-page="inbox"] [data-row][data-type="capture"]').filter({ visible: true }).first().click(); await wait(1200)
  const beside = await h.evaluate(() => {
    const on = (one) => one.checkVisibility({ visibilityProperty: true, opacityProperty: true })
    const rows = [...document.querySelectorAll('[data-page="inbox"] [data-row][data-type="task"]')].filter(on)
    const short = rows.flatMap((row) => {
      const name = row.querySelector('.private-text.truncate')
      if (!name || name.scrollWidth <= name.clientWidth) return []
      const last = Math.max(...[...name.parentElement.children].filter((one) => one === name || on(one)).map((one) => one.getBoundingClientRect().right))
      const left = row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight) - last
      return left > 24 ? [`${name.textContent}: ${Math.round(left)}px empty`] : []
    })
    const box = [...document.querySelectorAll('[data-made-chip] button')].find(on)
    const page = box?.closest('[data-page]').getBoundingClientRect()
    const words = box && (() => { const range = document.createRange(); range.selectNodeContents(box); return range.getBoundingClientRect() })()
    const list = rows[0]?.getBoundingClientRect()
    return { rows: rows.length, short, box: box ? Math.round(list.right - words.right) : null, wide: page && Math.round(list.width) }
  })
  await shot('inbox-dealt-with')
  check('the Inbox’s tasks beside an open note: no name is cut with empty room beside it, and the tick box’s words end inside the list',
    beside.rows > 0 && !beside.short.length && beside.box !== null && beside.box >= 0, JSON.stringify(beside))
}

check('no errors on the page', !c.errors.length, c.errors.slice(0, 3).join(' | '))
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`)
await c.close()
process.exit(results.every(Boolean) ? 0 : 1)
