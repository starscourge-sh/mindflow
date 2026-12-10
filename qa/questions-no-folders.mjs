// Questions lists every question flat: a folder is never a folder row there. A question that lives in a folder says so
// quietly on its row (the folder's icon and name, "Obsidian"), a plain label: a click on it opens the question, and ⌘[
// comes back to Questions. The user's book had 17 imported questions in the folder "Obsidian".
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-q/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox [SHOTS=<dir>] node qa/questions-no-folders.mjs
process.env.QA_ARGS ??= '--sandbox'
const { sandbox } = await import('./sandbox-lib.mjs')
import { checks } from './harness.mjs'

const { check, done } = checks()
const shots = process.env.SHOTS
const c = await sandbox({ width: 1200, height: 860 })
const { h, v, go } = c
const wait = (ms) => h.waitForTimeout(ms)
const look = () => h.evaluate(() => ({
  folders: [...document.querySelectorAll('[role="main"] [data-group-row]')].map((one) => one.innerText.replace(/\s+/g, ' ').trim()),
  rows: [...document.querySelectorAll('[role="main"] [data-row]')].map((one) => ({ id: one.getAttribute('data-id'), text: one.innerText.replace(/\s+/g, ' ').trim() }))
}))
const path = () => h.locator('[data-path-part]').allInnerTexts().then((all) => all.map((one) => one.trim().split('\n').at(-1).trim()).join(' › '))
try {
  await v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, pageHints: false })
  await v('settings:set', { hintRate: 0 })
  // A real folder (Folders) holding three questions, as an import left the user's; and one question loose.
  const folder = await v('folders:make', 'Obsidian')
  const inside = []
  for (const title of ['Why does ice float on water?', 'What makes a bridge sing in the wind?', 'How do bees agree on a new home?']) inside.push(await v('question:new', title))
  const loose = await v('question:new', 'Why is the sky darker at the zenith?')
  await v('folders:file', inside.map((id) => ({ type: 'question', id })), folder)
  // And one in a second folder: Questions drew folders as rows too.
  const drafts = await v('folders:make', 'Drafts')
  const written = await v('question:new', 'What do tides owe to the sun?')
  await v('folders:file', [{ type: 'question', id: written }], drafts)
  for (const view of ['view:question', 'view:article']) await h.evaluate((key) => localStorage.setItem(key, JSON.stringify({ sort: 'newest', group: 'none', filter: {}, density: 'list' })), view)
  await h.reload(); await wait(1500)
  for (const theme of ['light', 'dark']) {
    await c.theme(theme)
    await go('questions'); await wait(900)
    const seen = await look()
    if (shots) await h.screenshot({ path: `${shots}/questions-${theme}.png` })
    check(`${theme}: no folder row on Questions`, seen.folders.length === 0, JSON.stringify(seen.folders))
    const ids = seen.rows.map((one) => one.id)
    check(`${theme}: every question is a plain row: the first folder's three, the second folder's one and the loose one`, [...inside, written, loose].every((id) => ids.includes(id)), JSON.stringify(ids.length))
    const marked = await h.evaluate((ids) => ids.map((id) => document.querySelector(`[role="main"] [data-row][data-id="${id}"] [data-row-folder]`)?.textContent?.trim() ?? ''), inside)
    check(`${theme}: each question in the folder says "Obsidian"`, marked.every((one) => one === 'Obsidian'), JSON.stringify(marked))
    const bare = await h.evaluate((id) => !!document.querySelector(`[role="main"] [data-row][data-id="${id}"] [data-row-folder]`), loose)
    check(`${theme}: the loose question has no folder line`, !bare)
    const wrote = await h.evaluate((id) => document.querySelector(`[role="main"] [data-row][data-id="${id}"] [data-row-folder]`)?.textContent?.trim() ?? '', written)
    check(`${theme}: the one in the other folder says "Drafts"`, wrote === 'Drafts', wrote)
  }
  await c.theme('light'); await go('questions'); await wait(900)
  // Answered: a question in the folder answered shows there flat too, with its folder.
  await v('question:close', inside[0], 'answered')
  await go('questions'); await wait(400)
  // The tabs float at the page's foot (tab-chips.tsx FloatingSwitch), drawn outside the list: picked by name there.
  await h.locator('[data-float-switch] button', { hasText: /^Answered/ }).first().click(); await wait(900)
  const answered = await look()
  if (shots) await h.screenshot({ path: `${shots}/answered-light.png` })
  check('Answered: no folder row either, the answered one plain with its folder', answered.folders.length === 0 && answered.rows.some((one) => one.id === inside[0] && /Obsidian/.test(one.text)), JSON.stringify(answered))
  await h.locator('[data-float-switch] button', { hasText: /^Open/ }).first().click(); await wait(900)
  // The folder line is a plain, quiet label (lead's call, 6 Nov): a click is for the question, not a way into the folder. No hand of its own, not a stop for Tab, and a click on it is a click on the row.
  const mark = h.locator(`[role="main"] [data-row][data-id="${inside[1]}"] [data-row-folder]`)
  const label = await mark.evaluate((one) => ({ role: one.getAttribute('role'), tab: one.tabIndex, cursor: getComputedStyle(one).cursor, rowCursor: getComputedStyle(one.closest('[data-row]')).cursor, underline: getComputedStyle(one).textDecorationLine }))
  check('the folder line is a label: no button role, not a Tab stop, never underlined', !label.role && label.tab < 0 && label.underline === 'none', JSON.stringify(label))
  check('it takes the row\'s own hand, as every other word on the row', label.cursor === label.rowCursor, JSON.stringify(label))
  await mark.hover(); await wait(300)
  if (shots) await h.screenshot({ path: `${shots}/questions-hover-light.png` })
  const before = await path()
  await mark.click(); await wait(1200)
  if (shots) await h.screenshot({ path: `${shots}/clicked-folder-line-light.png` })
  const there = await path()
  const opened = await h.evaluate(() => document.querySelectorAll('.ProseMirror').length)
  check('a click on the line opens the question, never the folder', !/Obsidian/.test(there) && (there !== before || opened > 0), `${before} -> ${there}, editors ${opened}`)
  // ⌘[ (Back) from the question comes home to Questions.
  await h.keyboard.press('Meta+BracketLeft'); await wait(1200)
  if (shots) await h.screenshot({ path: `${shots}/after-back-light.png` })
  // The list has no path line (data-path-part is the open note's): Questions is back when its rows are, the question lit.
  const home = await h.evaluate((id) => ({ rows: document.querySelectorAll('[role="main"] [data-row]').length, editors: document.querySelectorAll('.ProseMirror').length, title: document.querySelector('[data-window-title], header h1')?.textContent ?? document.title }), inside[1])
  check('⌘[ returns to the Questions list', home.rows >= 5 && home.editors === 0, JSON.stringify(home))
    check('no page errors', !c.errors?.some((one) => /PAGEERROR/.test(one)), (c.errors ?? []).slice(0, 2).join(' | '))
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
